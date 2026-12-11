from http.server import BaseHTTPRequestHandler
import os

from run import send_station_availability


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        token = os.environ.get("TASHU_API_TOKEN", "").strip()
        send_station_availability(self, token)
