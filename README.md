# menubar.js

A JScript library to implement menubars into HTML Applications (.hta).

## Setup

1. Include the library at the bottom of your HTA:
   ```html
   <script src="menubar.js"></script>
   ```
2. Create a file named the same as your HTA, with "`.menubar.cfg`" at the end (e.g., `app.menubar.cfg` for `app.hta`) in your app directory.

## Syntax rules for menubar configurations

* **Top Headers (`#`)** ➔ Main menubar buttons (e.g., `# File`).
* **Sub-Headers (`##`)** ➔ Dropdown items inside the main button (e.g., `## Save`).
* **Main Actions** ➔ JScript written directly under a `# Header` runs instantly when clicked (cannot have dropdowns).
* **Dropdown Actions** ➔ JScript written under a `## Sub-Header` runs when that specific item is pressed.
* **Global Launch** ➔ Any JScript placed at the absolute top of the config file runs immediately when the app loads.
* **Exit HTA** ➔ Write `exit;` anywhere to close the host HTA window.

## Menubar configuration example

```javascript
var shell = new ActiveXObject("WScript.Shell");

# Exit
exit;

# Tools
## Popup
shell.Popup("Hello World!", 0, "Alert", 64);
## Website
shell.Run("https://github.com");
```
