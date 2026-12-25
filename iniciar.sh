#!/usr/bin/env bash
# Arranca Playbook Studio: revisa Node, crea .env, pregunta qué IA escribe (y su clave) si falta, instala, ofrece
# instalar ffmpeg y un navegador para el render final (apt o snap en Ubuntu, Homebrew en la Mac), avisa si está Demucs
# (opcional) y abre la app en el navegador.
# Uso:
#   bash iniciar.sh                 modo de trabajo: la app se recarga sola si cambia el código (http://localhost:5173)
#   bash iniciar.sh --produccion    para producir: arma la app una vez y la sirve más liviana (http://localhost:8787)
#   bash iniciar.sh --acceso        crea un ícono "Playbook Studio" en el menú de aplicaciones (Ubuntu) y termina
#   bash iniciar.sh --ia            vuelve a preguntar qué IA escribe
set -euo pipefail
cd "$(dirname "$0")"
here=$(pwd)
# Abierta desde el ícono del menú: si algo falla, la ventana espera antes de cerrarse para que se lea el error.
if [ "${PLAYBOOK_PAUSA:-}" = 1 ]; then
  trap 'echo; read -rp "Apretá Enter para cerrar esta ventana."' EXIT
fi

mode=dev
ask_ia=no
for arg in "$@"; do
  case "$arg" in
    --produccion|--producción|--prod) mode=prod ;;
    --ia) ask_ia=yes ;;
    --acceso) mode=acceso ;;
    *) echo "No conozco la opción $arg. Opciones: --produccion, --acceso, --ia"; exit 1 ;;
  esac
done

# --acceso: un ícono en el menú de aplicaciones que abre la app en modo producción (en una terminal, para ver el log).
if [ "$mode" = acceso ]; then
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  mkdir -p "$apps"
  file="$apps/playbook-studio.desktop"
  cat > "$file" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Playbook Studio
Comment=Historias, explicativos y publicidad (Máshogar, IMAN)
Exec=env PLAYBOOK_PAUSA=1 bash "$here/iniciar.sh" --produccion
Icon=$here/public/favicon.svg
Terminal=true
Categories=AudioVideo;Graphics;
DESKTOP
  chmod +x "$file"
  echo "Listo: buscá «Playbook Studio» en el menú de aplicaciones. Abre una terminal con la app; para cortarla, cerrala o Ctrl+C."
  exit 0
fi

# 1. Node 22.12 o más nuevo. Si vino con nvm y la terminal no lo cargó (el ícono del menú), se carga acá.
if ! command -v node >/dev/null 2>&1 && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  set +u
  # shellcheck disable=SC1091
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  set -u
fi
if ! command -v node >/dev/null 2>&1; then
  echo "No encontré Node. Instalalo con:"
  echo "  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash"
  echo "  source ~/.bashrc && nvm install 22"
  exit 1
fi
version=$(node -p 'process.versions.node')
major=${version%%.*}
minor=$(echo "$version" | cut -d. -f2)
if [ "$major" -lt 22 ] || { [ "$major" -eq 22 ] && [ "$minor" -lt 12 ]; }; then
  echo "Tenés Node $version y hace falta 22.12 o más nuevo. Actualizalo con: nvm install 22"
  exit 1
fi

# 2. El archivo .env (nunca se sube a GitHub).
if [ ! -f .env ]; then
  cp .env.example .env
  echo "Creé el archivo .env."
fi

# 3. Qué IA escribe. Se pregunta si todavía no hay ninguna clave, o con: bash iniciar.sh --ia
has_key() { grep -Eq "^$1=.+" .env; }
# Escribe NOMBRE=valor en .env: reemplaza la línea (aunque esté comentada con "# ") o la agrega al final.
set_var() {
  NAME="$1" VALUE="$2" awk '
    $0 ~ "^(# )?" ENVIRON["NAME"] "=" { if (!done) print ENVIRON["NAME"] "=" ENVIRON["VALUE"]; done = 1; next }
    { print }
    END { if (!done) print ENVIRON["NAME"] "=" ENVIRON["VALUE"] }
  ' .env > .env.tmp
  mv .env.tmp .env
  chmod 600 .env
}
ask_key() {
  echo "Pegá la clave de $1 y apretá Enter (no se ve mientras la pegás)."
  read -rs key
  echo
  if [ -z "$key" ]; then
    echo "Sin clave: la app arranca en modo de muestra."
    return 1
  fi
  set_var "$2" "$key"
  echo "Guardé la clave en .env."
}
# Guarda el modelo en la variable del proveedor (MOONSHOT_MODEL, NVIDIA_MODEL u OPENROUTER_MODEL).
ask_model() {
  read -rp "Modelo [$2]: " model
  set_var "$1" "${model:-$2}"
}

if [ "$ask_ia" = yes ] || { ! has_key KIMI_API_KEY && ! has_key ANTHROPIC_API_KEY && ! has_key MOONSHOT_API_KEY && ! has_key NVIDIA_API_KEY && ! has_key OPENROUTER_API_KEY; }; then
  echo
  echo "¿Qué IA escribe las historias? (También se elige y se cambia en la app: botón Modelos, arriba a la derecha.)"
  echo "  1) Claude (Anthropic)"
  echo "  2) Kimi directo (Moonshot)"
  echo "  3) Kimi por NVIDIA"
  echo "  4) Kimi por OpenRouter"
  echo "  5) Ninguna por ahora (modo de muestra)"
  read -rp "Elegí un número: " choice
  case "$choice" in
    1)
      ask_key "Claude" ANTHROPIC_API_KEY && set_var LLM_PROVIDER claude
      ;;
    2)
      if ask_key "Kimi (Moonshot)" MOONSHOT_API_KEY; then
        set_var LLM_PROVIDER moonshot
        ask_model MOONSHOT_MODEL kimi-k3
      fi
      ;;
    3)
      echo "En NVIDIA, la clave es solo el texto que empieza con nvapi- (no todo el JSON)."
      if ask_key "NVIDIA" NVIDIA_API_KEY; then
        set_var LLM_PROVIDER nvidia
        ask_model NVIDIA_MODEL moonshotai/kimi-k3
      fi
      ;;
    4)
      echo "En OpenRouter la clave empieza con sk-or-. Revisá el nombre exacto del modelo en openrouter.ai/models."
      if ask_key "OpenRouter" OPENROUTER_API_KEY; then
        set_var LLM_PROVIDER openrouter
        ask_model OPENROUTER_MODEL moonshotai/kimi-k3
      fi
      ;;
    *)
      echo "Modo de muestra. Para elegir después: bash iniciar.sh --ia"
      ;;
  esac
fi

# 4. Dependencias (solo la primera vez o si cambiaron).
if [ ! -d node_modules ] || [ package.json -nt node_modules ] || { [ -f package-lock.json ] && [ package-lock.json -nt node_modules ]; }; then
  echo "Instalando dependencias…"
  npm install
  touch node_modules
fi

# 5. ffmpeg y un navegador, para el render final de los explicativos (H.264, CRF 16). Sin ellos, todo lo demás anda igual.
yes_no() {
  read -rp "$1 [s/N]: " yes
  [ "$yes" = "s" ] || [ "$yes" = "S" ]
}
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo
  echo "No encontré ffmpeg. Hace falta solo para el render final de los explicativos."
  if command -v apt-get >/dev/null 2>&1; then
    if yes_no "¿Lo instalo con apt (te va a pedir tu contraseña de la compu)?"; then
      sudo apt-get update && sudo apt-get install -y ffmpeg
    fi
  elif command -v brew >/dev/null 2>&1; then
    if yes_no "¿Lo instalo con Homebrew?"; then
      brew install ffmpeg
    fi
  else
    echo "Instalalo con: sudo apt install ffmpeg (Ubuntu) o brew install ffmpeg (Mac)."
  fi
fi
if [ "$(uname -s)" = Linux ]; then
  chrome_path=$(grep -E '^CHROME_PATH=.+' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)
  found_browser=no
  if [ -n "$chrome_path" ]; then
    found_browser=yes
  else
    for b in /opt/google/chrome/chrome /usr/bin/google-chrome-stable /usr/bin/google-chrome /usr/bin/chromium /usr/bin/chromium-browser /snap/bin/chromium /usr/bin/microsoft-edge; do
      if [ -x "$b" ]; then found_browser=yes; break; fi
    done
  fi
  if [ "$found_browser" = no ]; then
    echo
    echo "No encontré Chrome ni Chromium. El render final abre uno sin ventana para pintar cada cuadro."
    if command -v snap >/dev/null 2>&1 && yes_no "¿Instalo Chromium con snap (te va a pedir tu contraseña)?"; then
      sudo snap install chromium
    else
      echo "Instalá Google Chrome (google.com/chrome) o: sudo snap install chromium"
    fi
  fi
fi
# 6. Demucs (opcional; lo instalás vos): separa un tema en batería y voz para el Reloj, la sincronización de letras y
# los explicativos con música propia. Acá solo se avisa si está.
demucs_bin=$(grep -E '^DEMUCS_BIN=.+' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)
demucs_bin=${demucs_bin/#\~/$HOME}
if { [ -n "$demucs_bin" ] && [ -x "$demucs_bin" ]; } || { [ -z "$demucs_bin" ] && command -v demucs >/dev/null 2>&1; }; then
  echo "Demucs: listo (Modelos → Demucs dice dónde lo usa la app)."
elif [ -n "$demucs_bin" ]; then
  echo
  echo "DEMUCS_BIN en .env apunta a $demucs_bin y ahí no hay un Demucs que se pueda abrir."
else
  echo
  echo "Opcional: Demucs no está. Sirve para videos de letra sin las pistas del tema y para explicativos con música propia."
  echo "  Cuándo conviene y cómo instalarlo: botón Modelos → Demucs, en la app."
fi

# 7. Arrancar y abrir el navegador cuando la app conteste.
open_when_ready() {
  local url="$1"
  (
    for _ in $(seq 1 120); do
      if node -e 'fetch(process.argv[1]).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))' "$url" 2>/dev/null; then
        if command -v xdg-open >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1
        elif command -v open >/dev/null 2>&1; then open "$url"
        fi
        exit 0
      fi
      sleep 1
    done
  ) &
}

port=$(grep -E '^PORT=[0-9]+' .env 2>/dev/null | tail -1 | cut -d= -f2 || true)
port=${port:-8787}
if [ "$mode" = prod ]; then
  # Se arma de nuevo solo si cambió algo desde el último armado.
  if [ ! -f dist/index.html ] || [ -n "$(find src shared public index.html vite.config.ts package.json -newer dist/index.html -print -quit 2>/dev/null)" ]; then
    echo "Armando la app (una sola vez, tarda unos segundos)…"
    npm run build
  fi
  echo
  echo "Playbook Studio en http://localhost:$port (se abre solo en el navegador). Para cortar: Ctrl+C."
  echo
  open_when_ready "http://localhost:$port"
  npm start
else
  echo
  echo "Abrí http://localhost:5173 en Chrome (se abre solo). Para cortar: Ctrl+C."
  echo
  open_when_ready "http://localhost:5173"
  npm run dev
fi
