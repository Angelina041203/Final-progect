# Как опубликовать сайт на PythonAnywhere

Сайт («Точка невозврата») раздаётся через `app.py` — маленькое Flask-приложение,
которое просто отдаёт файлы из папки `tochka/`. Сама логика сайта (HTML/CSS/JS)
не менялась ни на строчку.

## 0. Проверка перед публикацией

Обязательно сначала сверьте нормы с пометкой «требует сверки» в `tochka/js/data.js`
(поле `flag: "check"`) — это отдельная задача для юристов, я её не трогал.
Публиковать стоит уже сверенную версию.

## 1. Завести код в GitHub (если ещё нет)

Так проще всего перенести файлы на PythonAnywhere — через `git clone`.

```bash
git init
git add app.py requirements.txt tochka/
git commit -m "Публикация сайта"
```

Создайте пустой репозиторий на github.com и запушьте туда (или просто загрузите
файлы через веб-интерфейс GitHub, если с git пока не хочется разбираться).

## 2. Завести аккаунт на PythonAnywhere

- Идёте на **pythonanywhere.com** → **Pricing & signup** → **Create a Beginner account**.
- Бесплатно, карта не нужна. Получите адрес вида `имя.pythonanywhere.com`.

## 3. Загрузить код

В PythonAnywhere откройте **Consoles → Bash** и выполните:

```bash
git clone https://github.com/ваш-логин/ваш-репозиторий.git tochka-site
cd tochka-site
pip install --user -r requirements.txt
```

(Если не пользуетесь git — можно загрузить файлы вручную через вкладку **Files**:
создать папку, залить `app.py`, `requirements.txt` и всю папку `tochka/`.)

## 4. Настроить веб-приложение

- Вкладка **Web** → **Add a new web app** → домен `имя.pythonanywhere.com` → **Flask**
  → выберите версию Python (3.10 или новее).
- PythonAnywhere создаст свой файл-заглушку. Откройте ссылку **WSGI configuration file**
  (она в разделе Code на вкладке Web) и замените её содержимое на:

```python
import sys
path = '/home/ВАШЕ_ИМЯ/tochka-site'
if path not in sys.path:
    sys.path.insert(0, path)

from app import app as application
```

  (замените `ВАШЕ_ИМЯ` и `tochka-site` на реальный путь — его показывает команда `pwd`
  в консоли, где вы клонировали репозиторий).

- На вкладке **Web**, в разделе **Code**, поле **Source code** укажите путь к папке
  проекта (`/home/ВАШЕ_ИМЯ/tochka-site`).
- Нажмите зелёную кнопку **Reload**.

## 5. Проверить

Откройте `https://имя.pythonanywhere.com` — должен открыться сайт «Точка невозврата»,
а `https://имя.pythonanywhere.com/analytics.html` — служебная витрина (кодовое слово
для демонстрации — `profilaktika`, см. `tochka/js/analytics-page.js`).

## 6. QR-код для презентации

Как только сайт будет опубликован и у вас будет финальный URL — пришлите его мне,
я сгенерирую QR-код (PNG) для слайда защиты.

## Если что-то пойдёт не так прямо перед защитой

Самый надёжный запасной вариант — **GitHub Pages**: залить папку `tochka/` как
статику (без Flask вообще, ещё меньше того, что может сломаться). Если хотите
подстраховаться — скажите, настрою это тоже.
