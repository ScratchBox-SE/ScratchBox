FROM debian:trixie-slim AS main_builder
ENV CATALOG_NON_INTERACTIVE=1
ENV PS4_HOMEBREW_SDK=/opt/ps4-homebrew-sdk
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
	build-essential ca-certificates cmake clang lld llvm git pkg-config python3 tar wget patch

RUN wget -qO /tmp/sdk.tar.gz "https://github.com/ps4-homebrew-dev/pacbrew/releases/download/v0.8/ps4-homebrew-dev.tar.gz" && \
	tar -xzf /tmp/sdk.tar.gz -C / && rm -f /tmp/sdk.tar.gz

RUN git clone --depth 1 https://github.com/OpenOrbis/OpenOrbis-PS4-Toolchain.git /tmp/openorbis && \
	mkdir -p /opt/ps4-homebrew-sdk/target/include/orbis && \
	cp -r /tmp/openorbis/include/orbis/* /opt/ps4-homebrew-sdk/target/include/orbis && \
	rm -rf /tmp/openorbis

COPY . .

RUN /opt/ps4-homebrew-sdk/bin/orbis-cmake -B build-ps4 -DCMAKE_VERBOSE_MAKEFILE=OFF -DCMAKE_BUILD_TYPE=Release -DSE_BUNDLE=ON -DSE_APP_NAME=__SE_APP_NAME__ -DSE_APP_AUTHOR=__SE_APP_AUTHOR__ -DSE_APP_DESCRIPTION=__SE_APP_DESCRIPTION__ -DSE_APP_VERSION=__SE_APP_VERSION__ -DSE_APP_TITLEID=ABCD12345 && cmake --build build-ps4 -j2

COPY --from=toolkitctx capture-toolkit.sh /capture-toolkit.sh
RUN EXTRA_TOOLCHAIN_DIRS=/opt/ps4-homebrew-sdk sh /capture-toolkit.sh /app /app/build-ps4

FROM scratch AS exporter
COPY --from=main_builder /toolkit /
