from argparse import ArgumentParser
from functools import partial
from getpass import getpass
from http.client import HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import webbrowser


STATION_API = "https://bikeapp.tashu.or.kr:50041/v1/openapi/station"
MAX_RESPONSE_BYTES = 2_000_000
ENV_FILENAME = ".env"


def read_project_token(project_dir):
    try:
        lines = (project_dir / ENV_FILENAME).read_text(encoding="utf-8-sig").splitlines()
    except FileNotFoundError:
        return ""

    for line in lines:
        name, separator, value = line.partition("=")
        if not separator or name.strip() != "TASHU_API_TOKEN":
            continue
        token = value.strip()
        if len(token) >= 2 and token[0] in "\"'" and token[-1] == token[0]:
            token = token[1:-1].strip()
        return token
    return ""


def live_stations(token):
    request = Request(STATION_API, headers={"Accept": "application/json"})
    request.add_unredirected_header("api-token", token)
    with urlopen(request, timeout=6) as response:
        body = response.read(MAX_RESPONSE_BYTES + 1)
    if len(body) > MAX_RESPONSE_BYTES:
        raise ValueError("Unexpected station response size")

    payload = json.loads(body)
    if not isinstance(payload, dict) or payload.get("next") or not isinstance(payload.get("results"), list):
        raise ValueError("Expected a complete station list")

    stations = {}
    for row in payload["results"]:
        try:
            station_id, name = row["id"], row["name"]
            lat, lng = float(row["x_pos"]), float(row["y_pos"])
            count = int(row["parking_count"])
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
        if not isinstance(station_id, str) or not station_id or not isinstance(name, str) or not name:
            continue
        if not (-90 <= lat <= 90 and -180 <= lng <= 180 and count >= 0):
            continue
        stations[station_id] = {
            "id": station_id,
            "name": name,
            "address": row.get("address") or "",
            "lat": lat,
            "lng": lng,
            "count": count,
        }
    if not stations:
        raise ValueError("No valid stations")
    return list(stations.values())


def send_station_availability(request, token):
    status = 200
    if not token:
        data = {"source": "demo"}
    else:
        try:
            data = {"source": "live", "stations": live_stations(token)}
        except (HTTPException, OSError, ValueError):
            status = 502
            data = {"source": "unavailable"}

    body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    request.send_response(status)
    request.send_header("Content-Type", "application/json; charset=utf-8")
    request.send_header("Cache-Control", "no-store")
    request.send_header("Content-Length", str(len(body)))
    request.end_headers()
    request.wfile.write(body)


class PrototypeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, api_token, **kwargs):
        self.api_token = api_token
        super().__init__(*args, **kwargs)

    def send_head(self):
        try:
            filename = Path(self.translate_path(self.path)).resolve().name
        except (OSError, RuntimeError, ValueError):
            self.send_error(404)
            return None
        # Windows accepts alternate data streams and trailing dots or spaces in paths.
        if filename.partition(":")[0].rstrip(" .").casefold() == ENV_FILENAME:
            self.send_error(404)
            return None
        return super().send_head()

    def do_GET(self):
        if urlsplit(self.path).path != "/api/stations":
            super().do_GET()
            return
        send_station_availability(self, self.api_token)


def main():
    parser = ArgumentParser(description="Start the local Tashu prototype.")
    parser.add_argument("--port", type=int, default=8800, help="Local port (default: %(default)s).")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--live", action="store_true", help="Prompt for an official API token if needed.")
    args = parser.parse_args()
    project_dir = Path(__file__).resolve().parent
    try:
        api_token = read_project_token(project_dir) or os.environ.get("TASHU_API_TOKEN", "").strip()
    except (OSError, UnicodeError):
        parser.error("프로토타입 폴더의 .env 파일을 UTF-8 텍스트로 읽을 수 없습니다.")
    if args.live and not api_token:
        print("보안을 위해 붙여넣은 인증키는 화면에 표시되지 않습니다. 붙여넣은 뒤 Enter를 누르세요.", flush=True)
        api_token = getpass("타슈 Open API 인증키: ").strip()
        if not api_token:
            parser.error("인증키가 비어 있습니다. --live로 다시 실행한 뒤 인증키를 붙여넣고 Enter를 누르세요.")
    if api_token:
        print("인증키 입력 완료. 타슈 API 조회 모드로 실행합니다.", flush=True)
    handler = partial(PrototypeHandler, directory=str(project_dir / "public"), api_token=api_token)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print(f"Tashu prototype: {address}\nPress Ctrl+C to stop.", flush=True)
        if not args.no_browser:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
