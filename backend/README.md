# Backend

Установка зависимостей выполняется в виртуальном окружении из корня проекта:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements-dev.txt
```

Запуск:

```powershell
python -m uvicorn backend.app.main:app --reload
```

Проверка состояния доступна по адресу `http://127.0.0.1:8000/health`.
