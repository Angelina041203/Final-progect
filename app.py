"""
app.py — раздаёт сайт «Точка невозврата» (tochka/) как статику через Flask.

Сам сайт (index.html, analytics.html, css/, js/) не меняется ни на строчку —
он остаётся обычным HTML/CSS/JS и продолжает работать целиком в браузере.
Flask здесь нужен только чтобы дать сайту публичный URL для защиты (PythonAnywhere
и подобные площадки принимают именно WSGI-приложения на Python, а не голые
папки со статикой).

Локальный запуск:
    python app.py
    -> http://127.0.0.1:5000

Деплой на PythonAnywhere: см. DEPLOY.md.
"""

import os
from flask import Flask, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SITE_DIR = os.path.join(BASE_DIR, "tochka")

app = Flask(__name__, static_folder=None)


@app.route("/")
def index():
    return send_from_directory(SITE_DIR, "index.html")


@app.route("/<path:filename>")
def site_files(filename):
    # Отдаёт всё остальное: analytics.html, css/*, js/*.
    # Сам сайт ничего не отправляет на сервер, поэтому здесь нет ни одного
    # обработчика POST — Flask используется только как раздатчик файлов.
    return send_from_directory(SITE_DIR, filename)


if __name__ == "__main__":
    # PORT приходит от инструмента предпросмотра при автоподборе порта
    # (см. .claude/launch.json); без него — обычные 5000 для ручного запуска.
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
