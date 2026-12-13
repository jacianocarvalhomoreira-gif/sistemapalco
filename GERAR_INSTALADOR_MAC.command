#!/bin/bash
cd "$(dirname "$0")"

echo "=========================================================="
echo "  SISTEMA PALCO - GERANDO O INSTALADOR PARA MAC"
echo "=========================================================="
echo

if ! command -v npm >/dev/null 2>&1; then
    echo "O programa Node.js nao esta instalado neste Mac."
    echo "Vou abrir o site para voce baixar. Instale a versao LTS"
    echo "e depois de dois cliques neste arquivo de novo."
    open "https://nodejs.org/pt-br/download"
    read -p "Aperte ENTER para fechar..."
    exit 1
fi

echo "[1/2] Baixando os componentes (so demora na primeira vez)..."
npm install || { echo "Deu erro. Verifique a internet e tente de novo."; read -p "ENTER para fechar..."; exit 1; }

echo
echo "[2/2] Montando o instalador..."
npm run dist:mac || { echo "Deu erro. Verifique a internet e tente de novo."; read -p "ENTER para fechar..."; exit 1; }

echo
echo "=========================================================="
echo "  PRONTO! O instalador (.dmg) esta na pasta instaladores."
echo "=========================================================="
open "instaladores"
read -p "Aperte ENTER para fechar..."
