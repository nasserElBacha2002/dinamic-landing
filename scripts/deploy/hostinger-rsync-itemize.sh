#!/usr/bin/env bash
# Parseo de salida itemizada de rsync (--itemize-changes) usado por hostinger-rsync.sh.
# En push por SSH los archivos enviados aparecen como "<f..."; en destino local como ">f...".

# shellcheck shell=bash

# Lista rutas relativas de archivos que SOBRESCRIBEN contenido existente en el destino
# (excluye archivos nuevos cuyos 9 caracteres de atributos son "+++++++++").
hostinger_rsync_overwrite_paths() {
  awk '/^[<>]f/ && substr($1, 3, 9) != "+++++++++" { sub(/^[^ ]+ /, ""); print }' "$1"
}

hostinger_rsync_count_new_files() {
  awk '/^[<>]f/ && substr($1, 3, 9) == "+++++++++"' "$1" | wc -l | tr -d ' '
}

hostinger_rsync_count_overwrites() {
  hostinger_rsync_overwrite_paths "$1" | wc -l | tr -d ' '
}

hostinger_rsync_itemized_has_deletes() {
  grep -q '^\*deleting' "$1"
}