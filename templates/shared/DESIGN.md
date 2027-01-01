# DESIGN.md: {{PROJECT_NAME}}

> Extends the Molecule UI token system (`@molecule/app-ui` and `app/src/theme.css`). Values here override the defaults.

## Brand Colors

- Primary: `#4070e0`
- Primary Hover: `#6090f0`
- Primary Dark: `#3060c0`

## App-Specific Tokens

<!-- Override or add tokens specific to this app type -->

## Layout

- Content max-width: `1200px`
- Sidebar: `240px`
- Top bar: `56px`

## Reference

- Base design system: See `@molecule/app-ui` docs (`read_package_doc` / `npx mlcl docs @molecule/app-ui`) and `app/src/theme.css` for the complete token reference
- UIClassMap: Use `getClassMap()` from `@molecule/app-ui` rather than hardcoded class names, so a styling swap stays one bond
- Automation: Include `data-mol-id` on all interactive elements
