use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, State};

#[cfg(desktop)]
use notify::{Event, RecursiveMode, Watcher};
#[cfg(desktop)]
use std::collections::BTreeSet;
#[cfg(all(desktop, unix))]
use std::process::Command;
#[cfg(desktop)]
use std::sync::OnceLock;
#[cfg(desktop)]
use tauri::Emitter;

static LAST_SELF_WRITE_MS: AtomicU64 = AtomicU64::new(0);
#[cfg(desktop)]
static LAST_EMIT_MS: AtomicU64 = AtomicU64::new(0);

#[derive(Default)]
struct WorkspaceIndex(Mutex<HashMap<String, PathBuf>>);

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteFilePayload {
    pub id: String,
    pub title: String,
    pub folder_path: String,
    pub markdown: String,
    pub blocks_json: String,
    pub is_pinned: bool,
    pub font_family: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceFolder {
    pub path: String,
    pub name: String,
    pub parent_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspacePayload {
    pub root_dir: String,
    pub folders: Vec<WorkspaceFolder>,
    pub notes: Vec<NoteFilePayload>,
    pub trashed_ids: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct NoteMetaHeader<'a> {
    id: &'a str,
    title: &'a str,
    is_pinned: bool,
    font_family: &'a Option<String>,
    created_at: &'a str,
    updated_at: &'a str,
    blocks: &'a RawValue,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn mark_self_write() {
    LAST_SELF_WRITE_MS.store(now_ms(), Ordering::Relaxed);
}

#[cfg(desktop)]
fn workspace_root(app: &AppHandle) -> PathBuf {
    app.path()
        .document_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("Memoria")
}

#[cfg(mobile)]
fn workspace_root(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("Memoria")
}

fn validate_id(id: &str) -> Result<&str, String> {
    if id.is_empty()
        || id.contains('/')
        || id.contains('\\')
        || id.contains("..")
        || id.contains('\0')
    {
        return Err("Invalid item id".to_string());
    }
    Ok(id)
}

fn system_time_to_iso(time: SystemTime) -> String {
    let secs = time.duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let days = (secs / 86_400) as i64 + 719_468;
    let rem = secs % 86_400;
    let era = days.div_euclid(146_097);
    let doe = days.rem_euclid(146_097) as u64;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };
    format!(
        "{year:04}-{m:02}-{d:02}T{:02}:{:02}:{:02}Z",
        rem / 3600,
        (rem % 3600) / 60,
        rem % 60
    )
}

fn validate_within_workspace(root: &Path, user_path: &str) -> Result<PathBuf, String> {
    let rel = Path::new(user_path);
    for comp in rel.components() {
        if matches!(
            comp,
            std::path::Component::ParentDir
                | std::path::Component::RootDir
                | std::path::Component::Prefix(_)
        ) {
            return Err("Path escapes workspace root".to_string());
        }
    }
    ensure_workspace_dirs(root)?;
    let canon_root = std::fs::canonicalize(root).map_err(|e| e.to_string())?;
    let resolved = root.join(rel);

    let mut ancestor = resolved.as_path();
    let mut tail = Vec::new();
    while !ancestor.exists() {
        let Some(name) = ancestor.file_name() else {
            return Err("Path escapes workspace root".to_string());
        };
        tail.push(name.to_os_string());
        ancestor = ancestor
            .parent()
            .ok_or_else(|| "Path escapes workspace root".to_string())?;
    }
    let mut canonical = std::fs::canonicalize(ancestor).map_err(|e| e.to_string())?;
    if !canonical.starts_with(&canon_root) {
        return Err("Path escapes workspace root".to_string());
    }
    for seg in tail.into_iter().rev() {
        canonical.push(seg);
    }
    Ok(canonical)
}

fn ensure_workspace_dirs(root: &Path) -> Result<(), String> {
    fs::create_dir_all(root).map_err(|e| e.to_string())?;
    fs::create_dir_all(root.join(".trash")).map_err(|e| e.to_string())?;
    Ok(())
}

fn sanitize_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| match c {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        "Untitled".to_string()
    } else {
        trimmed.to_string()
    }
}

fn note_meta_comment(note: &NoteFilePayload) -> String {
    let empty_blocks = RawValue::from_string("[]".to_string()).expect("valid static json");
    let raw_blocks = serde_json::from_str::<Box<RawValue>>(&note.blocks_json)
        .unwrap_or(empty_blocks);
    let header = NoteMetaHeader {
        id: &note.id,
        title: &note.title,
        is_pinned: note.is_pinned,
        font_family: &note.font_family,
        created_at: &note.created_at,
        updated_at: &note.updated_at,
        blocks: &raw_blocks,
    };
    let json = serde_json::to_string(&header).unwrap_or_else(|_| "{}".to_string());
    format!("<!-- memoria-meta {json} -->")
}

fn parse_note_file(path: &Path, root: &Path) -> Option<NoteFilePayload> {
    let raw = fs::read_to_string(path).ok()?;
    let rel_parent = path
        .parent()
        .and_then(|p| p.strip_prefix(root).ok())
        .map(|p| p.to_string_lossy().replace('\\', "/"))
        .unwrap_or_default();

    let stem = path.file_stem()?.to_string_lossy().to_string();
    let default_id = stem.rsplit("--").next().unwrap_or(&stem).to_string();

    if let Some(rest) = raw.strip_prefix("<!-- memoria-meta ") {
        if let Some((json_str, md_body)) = rest.split_once(" -->") {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_str) {
                return Some(NoteFilePayload {
                    id: val
                        .get("id")
                        .and_then(|v| v.as_str())
                        .unwrap_or(&default_id)
                        .to_string(),
                    title: val
                        .get("title")
                        .and_then(|v| v.as_str())
                        .unwrap_or(&stem)
                        .to_string(),
                    folder_path: rel_parent,
                    markdown: md_body.trim_start_matches(['\r', '\n']).to_string(),
                    blocks_json: val
                        .get("blocks")
                        .map(|b| b.to_string())
                        .unwrap_or_else(|| "[]".to_string()),
                    is_pinned: val.get("isPinned").and_then(|v| v.as_bool()).unwrap_or(false),
                    font_family: val
                        .get("fontFamily")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string()),
                    created_at: val
                        .get("createdAt")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    updated_at: val
                        .get("updatedAt")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                });
            }
        }
    }

    // External plain .md file created outside Memoria
    let title = raw
        .lines()
        .find(|l| l.starts_with("# "))
        .map(|l| l.trim_start_matches("# ").trim().to_string())
        .unwrap_or(stem);

    let mtime_iso = fs::metadata(path)
        .and_then(|m| m.modified())
        .map(system_time_to_iso)
        .unwrap_or_default();

    Some(NoteFilePayload {
        id: default_id,
        title,
        folder_path: rel_parent,
        markdown: raw,
        blocks_json: "[]".to_string(),
        is_pinned: false,
        font_family: None,
        created_at: mtime_iso.clone(),
        updated_at: mtime_iso,
    })
}

fn walk_workspace(
    dir: &Path,
    root: &Path,
    folders: &mut Vec<WorkspaceFolder>,
    notes: &mut Vec<NoteFilePayload>,
    index: &mut HashMap<String, PathBuf>,
) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            let rel = path
                .strip_prefix(root)
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_default();
            let parent = path
                .parent()
                .and_then(|p| p.strip_prefix(root).ok())
                .map(|p| p.to_string_lossy().replace('\\', "/"))
                .unwrap_or_default();
            folders.push(WorkspaceFolder {
                path: rel,
                name,
                parent_path: parent,
            });
            walk_workspace(&path, root, folders, notes, index);
        } else if path.extension().and_then(|e| e.to_str()) == Some("md") {
            if let Some(note) = parse_note_file(&path, root) {
                index.insert(note.id.clone(), path);
                notes.push(note);
            }
        }
    }
}

fn find_note_path_by_id(dir: &Path, id: &str) -> Option<PathBuf> {
    let suffix = format!("--{id}.md");
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            if let Some(found) = find_note_path_by_id(&path, id) {
                return Some(found);
            }
        } else if name.ends_with(&suffix) {
            return Some(path);
        }
    }
    None
}

fn lookup_note_path(index: &WorkspaceIndex, root: &Path, id: &str) -> Option<PathBuf> {
    if let Ok(map) = index.0.lock() {
        if let Some(cached) = map.get(id) {
            if cached.exists() {
                return Some(cached.clone());
            }
        }
    }
    let found = find_note_path_by_id(root, id);
    if let (Some(ref path), Ok(mut map)) = (&found, index.0.lock()) {
        map.insert(id.to_string(), path.clone());
    }
    found
}

#[tauri::command]
async fn read_workspace(app: AppHandle) -> Result<WorkspacePayload, String> {
    let root = workspace_root(&app);
    let (payload, new_index) = tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        let mut folders = Vec::new();
        let mut notes = Vec::new();
        let mut new_index = HashMap::new();
        walk_workspace(&root, &root, &mut folders, &mut notes, &mut new_index);

        let mut trashed_ids = Vec::new();
        if let Ok(entries) = fs::read_dir(root.join(".trash")) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if let Some(stem) = name.strip_suffix(".md") {
                    if let Some(id) = stem.rsplit("--").next() {
                        trashed_ids.push(id.to_string());
                    }
                }
            }
        }

        Ok::<_, String>((
            WorkspacePayload {
                root_dir: root.to_string_lossy().to_string(),
                folders,
                notes,
                trashed_ids,
            },
            new_index,
        ))
    })
    .await
    .map_err(|e| e.to_string())??;

    let state: State<'_, WorkspaceIndex> = app.state();
    if let Ok(mut map) = state.0.lock() {
        *map = new_index;
    }
    Ok(payload)
}

#[tauri::command]
async fn write_note(app: AppHandle, note: NoteFilePayload) -> Result<(), String> {
    validate_id(&note.id)?;
    let root = workspace_root(&app);
    let cached_old = app
        .state::<WorkspaceIndex>()
        .0
        .lock()
        .ok()
        .and_then(|m| m.get(&note.id).cloned())
        .filter(|p| p.exists());

    let note_id = note.id.clone();
    let written_path = tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        mark_self_write();

        let target_dir = if note.folder_path.is_empty() {
            root.clone()
        } else {
            validate_within_workspace(&root, &note.folder_path)?
        };
        fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;

        let file_name = format!("{}--{}.md", sanitize_name(&note.title), note.id);
        let target_path = target_dir.join(file_name);

        // Remove previous filename/location if renamed or moved
        let old_path = cached_old.or_else(|| find_note_path_by_id(&root, &note.id));
        if let Some(old_path) = old_path {
            if old_path != target_path {
                let _ = fs::remove_file(old_path);
            }
        }

        let body = format!("{}\n\n{}\n", note_meta_comment(&note), note.markdown.trim_end());
        fs::write(&target_path, body).map_err(|e| e.to_string())?;
        Ok::<_, String>(target_path)
    })
    .await
    .map_err(|e| e.to_string())??;

    if let Ok(mut map) = app.state::<WorkspaceIndex>().0.lock() {
        map.insert(note_id, written_path);
    }
    Ok(())
}

#[tauri::command]
async fn create_folder(app: AppHandle, folder_path: String) -> Result<(), String> {
    let root = workspace_root(&app);
    tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        mark_self_write();
        let target = validate_within_workspace(&root, &folder_path)?;
        fs::create_dir_all(target).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn rename_item(
    app: AppHandle,
    old_path: String,
    new_path: String,
) -> Result<(), String> {
    let root = workspace_root(&app);
    let (old_canon, new_canon) = tauri::async_runtime::spawn_blocking(move || {
        mark_self_write();
        let old = validate_within_workspace(&root, &old_path)?;
        let new_target = validate_within_workspace(&root, &new_path)?;
        fs::rename(&old, &new_target).map_err(|e| e.to_string())?;
        Ok::<_, String>((old, new_target))
    })
    .await
    .map_err(|e| e.to_string())??;

    if let Ok(mut map) = app.state::<WorkspaceIndex>().0.lock() {
        for path in map.values_mut() {
            if let Ok(rel) = path.strip_prefix(&old_canon) {
                *path = new_canon.join(rel);
            } else if *path == old_canon {
                *path = new_canon.clone();
            }
        }
    }
    Ok(())
}

#[tauri::command]
async fn trash_item(
    app: AppHandle,
    id: String,
    folder_path: Option<String>,
) -> Result<(), String> {
    validate_id(&id)?;
    let root = workspace_root(&app);
    let app_for_lookup = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        mark_self_write();

        if let Some(rel_folder) = folder_path {
            let src = validate_within_workspace(&root, &rel_folder)?;
            if src.exists() {
                let dest = root
                    .join(".trash")
                    .join(format!("folder--{}", sanitize_name(&rel_folder)));
                fs::rename(&src, dest).map_err(|e| e.to_string())?;
                if let Ok(mut map) = app_for_lookup.state::<WorkspaceIndex>().0.lock() {
                    map.retain(|_, p| !p.starts_with(&src));
                }
            }
            return Ok(());
        }

        let src = lookup_note_path(&app_for_lookup.state::<WorkspaceIndex>(), &root, &id);
        if let Some(src) = src {
            if let Some(file_name) = src.file_name() {
                let dest = root.join(".trash").join(file_name);
                fs::rename(src, dest).map_err(|e| e.to_string())?;
            }
        }
        if let Ok(mut map) = app_for_lookup.state::<WorkspaceIndex>().0.lock() {
            map.remove(&id);
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn restore_item(
    app: AppHandle,
    id: String,
    folder_path: Option<String>,
    target_folder: Option<String>,
) -> Result<(), String> {
    validate_id(&id)?;
    let root = workspace_root(&app);
    let app_for_state = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        mark_self_write();

        let trash_dir = root.join(".trash");
        if let Some(rel_folder) = folder_path {
            let dest = validate_within_workspace(&root, &rel_folder)?;
            let src = trash_dir.join(format!("folder--{}", sanitize_name(&rel_folder)));
            if src.exists() {
                fs::rename(src, dest).map_err(|e| e.to_string())?;
            }
            return Ok(());
        }

        let dest_dir = match target_folder.filter(|s| !s.is_empty()) {
            Some(tf) => {
                let dir = validate_within_workspace(&root, &tf)?;
                fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
                dir
            }
            None => root.clone(),
        };

        let suffix = format!("--{id}.md");
        if let Ok(entries) = fs::read_dir(&trash_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.ends_with(&suffix) {
                    let dest_path = dest_dir.join(name);
                    fs::rename(entry.path(), &dest_path).map_err(|e| e.to_string())?;
                    if let Ok(mut map) = app_for_state.state::<WorkspaceIndex>().0.lock() {
                        map.insert(id, dest_path);
                    }
                    break;
                }
            }
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn permanently_delete_item(app: AppHandle, id: String) -> Result<(), String> {
    validate_id(&id)?;
    let root = workspace_root(&app);
    let app_for_state = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        ensure_workspace_dirs(&root)?;
        mark_self_write();

        let trash_dir = root.join(".trash");
        let suffix = format!("--{id}.md");
        if let Ok(entries) = fs::read_dir(&trash_dir) {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.ends_with(&suffix) {
                    fs::remove_file(entry.path()).map_err(|e| e.to_string())?;
                    break;
                }
            }
        }
        if let Ok(mut map) = app_for_state.state::<WorkspaceIndex>().0.lock() {
            map.remove(&id);
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(desktop)]
#[tauri::command]
async fn list_system_fonts() -> Vec<String> {
    static SYSTEM_FONTS: OnceLock<Vec<String>> = OnceLock::new();
    if let Some(cached) = SYSTEM_FONTS.get() {
        return cached.clone();
    }
    let fonts = tauri::async_runtime::spawn_blocking(|| {
        let mut db = fontdb::Database::new();
        db.load_system_fonts();
        let mut families = BTreeSet::new();
        for face in db.faces() {
            for (name, _) in &face.families {
                if !name.starts_with('.') {
                    families.insert(name.clone());
                }
            }
        }
        families.into_iter().collect::<Vec<_>>()
    })
    .await
    .unwrap_or_default();
    let _ = SYSTEM_FONTS.set(fonts.clone());
    fonts
}

#[cfg(mobile)]
#[tauri::command]
async fn list_system_fonts() -> Vec<String> {
    Vec::new()
}

#[cfg(desktop)]
#[tauri::command]
fn shutdown_dev_server(app: AppHandle) -> Result<(), String> {
    let cwd_pid = PathBuf::from(".memoria.pid");
    let parent_pid = PathBuf::from("../.memoria.pid");
    let pid_file = if cwd_pid.exists() {
        Some(cwd_pid)
    } else if parent_pid.exists() {
        Some(parent_pid)
    } else {
        None
    };

    if let Some(path) = pid_file {
        #[cfg(unix)]
        if let Ok(pid_str) = fs::read_to_string(&path) {
            let pid = pid_str.trim();
            if !pid.is_empty() && pid.chars().all(|c| c.is_ascii_digit()) {
                let is_dev_proc = Command::new("ps")
                    .args(["-p", pid, "-o", "command="])
                    .output()
                    .map(|out| {
                        let cmd = String::from_utf8_lossy(&out.stdout).to_lowercase();
                        out.status.success()
                            && (cmd.contains("vite")
                                || cmd.contains("node")
                                || cmd.contains("memoria"))
                    })
                    .unwrap_or(false);
                if is_dev_proc {
                    let _ = Command::new("kill").args(["-TERM", pid]).status();
                }
            }
        }
        let _ = fs::remove_file(path);
    }

    app.exit(0);
    Ok(())
}

#[cfg(mobile)]
#[tauri::command]
fn shutdown_dev_server(_app: AppHandle) -> Result<(), String> {
    Ok(())
}

#[cfg(desktop)]
fn start_file_watcher(app: AppHandle) {
    let root = workspace_root(&app);
    let _ = ensure_workspace_dirs(&root);

    std::thread::spawn(move || {
        let app_handle = app.clone();
        let Ok(mut watcher) = notify::recommended_watcher(move |res: notify::Result<Event>| {
            if let Ok(event) = res {
                let is_trash = event
                    .paths
                    .iter()
                    .any(|p| p.to_string_lossy().contains(".trash"));
                if is_trash {
                    return;
                }
                if now_ms().saturating_sub(LAST_SELF_WRITE_MS.load(Ordering::Relaxed)) < 600 {
                    return;
                }
                let now = now_ms();
                let last_emit = LAST_EMIT_MS.load(Ordering::Relaxed);
                if now.saturating_sub(last_emit) < 250 {
                    return;
                }
                LAST_EMIT_MS.store(now, Ordering::Relaxed);
                let _ = app_handle.emit("workspace-changed", ());
            }
        }) else {
            return;
        };

        if watcher.watch(&root, RecursiveMode::Recursive).is_ok() {
            loop {
                std::thread::sleep(std::time::Duration::from_secs(60));
            }
        }
    });
}

#[cfg(mobile)]
fn start_file_watcher(_app: AppHandle) {}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WorkspaceIndex::default())
        .setup(|app| {
            start_file_watcher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_workspace,
            write_note,
            create_folder,
            rename_item,
            trash_item,
            restore_item,
            permanently_delete_item,
            list_system_fonts,
            shutdown_dev_server
        ])
        .run(tauri::generate_context!())
        .expect("error while running Memoria");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validate_id_rejects_traversal_and_accepts_valid() {
        assert!(validate_id("").is_err());
        assert!(validate_id("a/b").is_err());
        assert!(validate_id("a\\b").is_err());
        assert!(validate_id("..").is_err());
        assert!(validate_id("a..b").is_err());
        assert!(validate_id("abc\0def").is_err());
        assert_eq!(validate_id("note-123_abc").unwrap(), "note-123_abc");
    }

    #[test]
    fn sanitize_name_strips_forbidden_and_handles_blank() {
        assert_eq!(sanitize_name("  "), "Untitled");
        assert_eq!(sanitize_name("///"), "---");
        assert_eq!(sanitize_name("My:Note?*\"<>|"), "My-Note------");
        assert_eq!(sanitize_name(" Journal "), "Journal");
    }

    #[test]
    fn validate_within_workspace_blocks_escape() {
        let root = std::env::temp_dir().join(format!("memoria-test-{}", now_ms()));
        ensure_workspace_dirs(&root).unwrap();
        assert!(validate_within_workspace(&root, "../escape").is_err());
        assert!(validate_within_workspace(&root, "/etc/passwd").is_err());
        let ok = validate_within_workspace(&root, "Notes/Sub").unwrap();
        let canon_root = fs::canonicalize(&root).unwrap();
        assert!(ok.starts_with(&canon_root));
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn note_meta_comment_and_parse_roundtrip() {
        let root = std::env::temp_dir().join(format!("memoria-rt-{}", now_ms()));
        ensure_workspace_dirs(&root).unwrap();
        let note = NoteFilePayload {
            id: "abc-123".to_string(),
            title: "Hello".to_string(),
            folder_path: "".to_string(),
            markdown: "Body line".to_string(),
            blocks_json: r#"[{"id":"b1","type":"paragraph","content":"Body line"}]"#.to_string(),
            is_pinned: true,
            font_family: Some("Inter".to_string()),
            created_at: "2026-01-01T00:00:00Z".to_string(),
            updated_at: "2026-01-02T00:00:00Z".to_string(),
        };
        let path = root.join("Hello--abc-123.md");
        let body = format!("{}\n\n{}\n", note_meta_comment(&note), note.markdown.trim_end());
        fs::write(&path, body).unwrap();

        let parsed = parse_note_file(&path, &root).expect("should parse");
        assert_eq!(parsed.id, "abc-123");
        assert_eq!(parsed.title, "Hello");
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&parsed.blocks_json).unwrap(),
            serde_json::from_str::<serde_json::Value>(&note.blocks_json).unwrap()
        );
        assert!(parsed.is_pinned);
        assert_eq!(parsed.font_family.as_deref(), Some("Inter"));
        assert_eq!(parsed.markdown.trim(), "Body line");
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn parse_note_file_handles_crlf_line_endings() {
        let root = std::env::temp_dir().join(format!("memoria-crlf-{}", now_ms()));
        ensure_workspace_dirs(&root).unwrap();
        let path = root.join("Win--w1.md");
        let content = "<!-- memoria-meta {\"id\":\"w1\",\"title\":\"Win\",\"isPinned\":false,\"fontFamily\":null,\"createdAt\":\"2026-01-01T00:00:00Z\",\"updatedAt\":\"2026-01-01T00:00:00Z\",\"blocks\":[]} -->\r\n\r\nLine 1\r\nLine 2\r\n";
        fs::write(&path, content).unwrap();

        let parsed = parse_note_file(&path, &root).expect("should parse CRLF note");
        assert_eq!(parsed.id, "w1");
        assert_eq!(parsed.title, "Win");
        assert_eq!(parsed.markdown, "Line 1\r\nLine 2\r\n");
        let _ = fs::remove_dir_all(&root);
    }
}
