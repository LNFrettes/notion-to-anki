# Notion ZIP HTML → Anki (.apkg) Wizard

Front web para:

1. Cargar un ZIP exportado desde Notion en formato HTML.
2. Detectar títulos `h1/h2/h3` y toggles.
3. Seleccionar por títulos qué toggles exportar.
4. Definir el nombre del mazo.
5. Descargar un archivo `.apkg` listo para importar en Anki.

## Stack

- React + Vite + TypeScript
- Parseo en cliente con `DOMParser`
- Lectura y empaquetado ZIP con `jszip`
- Exportación local de `.apkg`
- Tests unitarios con Vitest + jsdom

## Scripts

- `pnpm dev`: ejecutar en local
- `pnpm lint`: linting
- `pnpm test`: tests unitarios
- `pnpm build`: build de producción

## Flujo de uso

1. Abre la app y carga un archivo `.zip` exportado por Notion.
2. En el paso 2, marca/desmarca títulos y toggles.
3. En el paso 3, escribe el nombre del mazo.
4. Descarga el archivo `.apkg` e impórtalo directamente en Anki.

## Formato de exportación

- Archivo `.apkg` listo para Anki.
- Las tarjetas se generan a partir de toggles seleccionados.
- `front`: título del toggle.
- `back`: contenido HTML del toggle.
- `tags`: jerarquía de títulos normalizada.

## Alcance y limitaciones del MVP

- Este MVP requiere un ZIP de Notion que incluya `.html` y assets.
- El preview resuelve imágenes con object URLs locales.
- El export empaqueta imágenes detectadas para conservar contenido visual en Anki.
