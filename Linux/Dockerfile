FROM --platform=linux/amd64 ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive \
    APPIMAGE_EXTRACT_AND_RUN=1 \
    PATH="/root/.cargo/bin:${PATH}"

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    wget \
    file \
    ca-certificates \
    pkg-config \
    libssl-dev \
    libgtk-3-dev \
    libwebkit2gtk-4.1-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    patchelf \
    rpm \
    squashfs-tools \
    xdg-utils \
    libfuse2 \
    xz-utils \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal

WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx tauri build --bundles deb,rpm
RUN mkdir -p /out \
    && cp src-tauri/target/release/bundle/deb/*.deb /out/ \
    && cp src-tauri/target/release/bundle/rpm/*.rpm /out/ \
    && cp src-tauri/target/release/memoria /out/memoria-linux-x86_64

RUN (npx tauri build --bundles appimage \
     && cp src-tauri/target/release/bundle/appimage/*.AppImage /out/) \
    || bash -euo pipefail -c '\
        TOOLS=/src/src-tauri/target/release/bundle/appimage/tools; \
        APPDIR=/src/src-tauri/target/release/bundle/appimage/Memoria.AppDir; \
        WORK=/tmp/appimage-build; mkdir -p "$WORK"; \
        python3 -c '\''import pathlib,struct,subprocess; [((lambda d,t,name: (subprocess.run(["rm","-rf",t],check=True), subprocess.run(["unsquashfs","-q","-o",str(next(i for i in range(len(d)-96) if d[i:i+4]==b"hsqs" and struct.unpack_from("<HH",d,i+28)==(4,0))),"-d",t,name],check=True)))(pathlib.Path(n).read_bytes(),t,n)) for n,t in [("'"$TOOLS"'/linuxdeploy-07333c6-x86_64.AppImage","'"$WORK"'/ld"),("'"$TOOLS"'/linuxdeploy-plugin-appimage.AppImage","'"$WORK"'/pi")]]'\''; \
        cp "$TOOLS/linuxdeploy-plugin-gtk.sh" "$WORK/ld/usr/bin/" 2>/dev/null || true; \
        PATH="$WORK/ld/usr/bin:$WORK/pi/usr/bin:$PATH" NO_STRIP=true LINUXDEPLOY_OUTPUT_VERSION=2.0.0 OUTPUT=/out/Memoria_2.0.0_amd64.AppImage "$WORK/ld/usr/bin/linuxdeploy" --appdir "$APPDIR" --plugin gtk --output appimage' \
    && chmod +x /out/*.AppImage /out/memoria-linux-x86_64 \
    && ls -lh /out/
