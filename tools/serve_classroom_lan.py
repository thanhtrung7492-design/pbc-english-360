"""Serve the offline portal with byte ranges on a private address or a selected Wi-Fi adapter."""

from argparse import ArgumentParser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
import mimetypes
import re
import socket
import stat
import subprocess


ROOT = Path(__file__).absolute().parent.parent
BASELINE = "eacc22ecda39d48e09631e15376c1e885e48c644"
WEB_ROOTS = ("assets/", "courtyard_360/", "vendor/", "qr_share/")
PUBLIC_FILES = {"portal_index.html", "index.html", "en_unit5_practice_lab.html",
                "catalog.js", "teacher_review.html"}
WEB_TYPES = {".html", ".css", ".js", ".mjs", ".json", ".svg", ".webp", ".jpg",
             ".jpeg", ".png", ".woff", ".woff2", ".mp3", ".mp4", ".webm",
             ".ogg", ".wav", ".m4a", ".glb", ".gltf", ".bin", ".wasm", ".vtt"}
PRIVATE_LANS = tuple(IPv4Network(net) for net in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))


def public_files():
    paths = subprocess.check_output(
        ["git", "--no-optional-locks", "ls-tree", "-rz", "--name-only", BASELINE,
         "--", "assets", "courtyard_360", "vendor", "qr_share"], cwd=ROOT
    ).decode("utf-8").split("\0")
    files = PUBLIC_FILES | {p for p in paths if p.startswith(WEB_ROOTS)
                            and PurePosixPath(p).suffix.lower() in WEB_TYPES}
    for name in ("courtyard-wide", "courtyard-mobile", "pho-still", "pottery-still",
                 "object-pho", "object-rolls", "object-orange", "object-lemon", "object-clay",
                 "practice-7", "practice-9", "teaching-observe", "teaching-pairs", "teaching-share",
                 "class-9-6-a-detail", "class-9-6-board", "class-9-6-rear", "class-9-4-board",
                 "class-9-4-rear", "panorama-9-4", "panorama-9-6-v2"):
        files.add("assets/v6_3/" + name + ".webp")
    files.update({"assets/v6_3/pho-preview.mp4", "assets/v6_3/pottery-preview.mp4"})
    files.update({"assets/v6_3/flight-stage.js", "vendor/cinematic/gsap-3.12.7.min.js",
                  "vendor/cinematic/ScrollTrigger-3.12.7.min.js", "vendor/cinematic/lenis-1.3.17.min.js",
                  "vendor/three.min.js", "assets/v6_3/daylight-model.js", "assets/v6_3/daylight-stage.js",
                  "assets/v6_3/daylight-still.webp", "assets/v6_3/school-badge.jpg", "assets/v6_3/an-hai-badge.jpg"})
    files.update({"assets/v6_3/pottery-workshop-loop.mp4", "assets/v6_3/pottery-workshop-still.webp",
                  "assets/v6_3/thanh-ha-wheel-16x9.mp4", "assets/v6_3/thanh-ha-wheel-16x9-poster.webp",
                  "assets/v6_3/classroom-reading.css", "assets/v6_3/practice-7-reading.webp",
                  "assets/v6_3/practice-9-reading.webp"})
    return frozenset(files)


def direct_file(relative):
    candidate = ROOT
    for part in PurePosixPath(relative).parts:
        candidate = candidate / part
        info = candidate.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise FileNotFoundError
    if not stat.S_ISREG(info.st_mode):
        raise FileNotFoundError
    return candidate


def byte_range(value, size):
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", value.strip())
    if not match or not any(match.groups()) or size == 0:
        raise ValueError
    start, end = match.groups()
    if start:
        first = int(start)
        last = min(int(end), size - 1) if end else size - 1
    else:
        first, last = max(0, size - int(end)), size - 1
    if not 0 <= first <= last < size:
        raise ValueError
    return first, last


class Portal(BaseHTTPRequestHandler):
    server_version = "SchoolPortal"
    sys_version = ""

    def log_message(self, *_):
        pass

    def do_HEAD(self):
        self.serve_file(False)

    def do_GET(self):
        self.serve_file(True)

    def reject_write(self):
        self.send_response(HTTPStatus.METHOD_NOT_ALLOWED)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Length", "0")
        self.end_headers()

    do_POST = do_PUT = do_PATCH = do_DELETE = reject_write

    def serve_file(self, send_body):
        try:
            path = unquote(urlsplit(self.path).path, errors="strict")
            if not path.startswith("/") or path.startswith("//") or "\\" in path or ":" in path:
                raise ValueError
            # Chromium asks for this automatically on legacy pages without an icon.
            if path == "/favicon.ico":
                self.send_response(HTTPStatus.NO_CONTENT)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            path = path[1:]
            if not path:
                path = "portal_index.html"
            elif path.endswith("/"):
                path += "index.html"
            if path not in self.server.public:
                raise FileNotFoundError
            target = direct_file(path)
            handle = target.open("rb")
        except (OSError, ValueError, UnicodeError):
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        with handle:
            size = target.stat().st_size
            first, last = 0, size - 1
            status = HTTPStatus.OK
            if self.headers.get("Range") is not None:
                try:
                    first, last = byte_range(self.headers["Range"], size)
                except ValueError:
                    self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                status = HTTPStatus.PARTIAL_CONTENT
            self.send_response(status)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "application/octet-stream")
            self.send_header("Content-Length", str(last - first + 1))
            self.send_header("X-Content-Type-Options", "nosniff")
            if status == HTTPStatus.PARTIAL_CONTENT:
                self.send_header("Content-Range", f"bytes {first}-{last}/{size}")
            self.end_headers()
            if send_body:
                handle.seek(first)
                remaining = last - first + 1
                try:
                    while remaining:
                        chunk = handle.read(min(65536, remaining))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass


def wifi_server(interface, parser):
    try:
        from psutil import net_if_addrs
    except ImportError:
        parser.error("Binding to all addresses requires psutil for Wi-Fi interface selection.")

    def radio_addresses():
        addresses = (IPv4Address(item.address) for item in net_if_addrs().get(interface, ())
                     if item.family == socket.AF_INET)
        return {ip for ip in addresses if any(ip in network for network in PRIVATE_LANS)}

    if not radio_addresses():
        parser.error("The selected Wi-Fi adapter has no private IPv4 address.")

    class WiFiServer(ThreadingHTTPServer):
        def verify_request(self, connection, client_address):
            local = IPv4Address(connection.getsockname()[0])
            peer = IPv4Address(client_address[0])
            if local.is_loopback:
                return peer.is_loopback
            return local in radio_addresses() and any(peer in network for network in PRIVATE_LANS)

    return WiFiServer


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--bind", required=True, type=IPv4Address)
    parser.add_argument("--port", type=int, default=8763)
    parser.add_argument("--wifi-interface", help="Wi-Fi adapter name for a wildcard listener and localhost.")
    options = parser.parse_args()
    server = ThreadingHTTPServer
    if options.bind.is_unspecified and options.wifi_interface:
        server = wifi_server(options.wifi_interface, parser)
    elif not (options.bind.is_loopback or any(options.bind in net for net in PRIVATE_LANS)):
        parser.error("Choose the private IPv4 address of the classroom LAN.")
    for directory in [*reversed(ROOT.parents), ROOT]:
        info = directory.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            parser.error("The portal root must be a direct local directory.")
    allowed = public_files()
    with server((str(options.bind), options.port), Portal) as httpd:
        httpd.public = allowed
        httpd.serve_forever()


if __name__ == "__main__":
    main()
