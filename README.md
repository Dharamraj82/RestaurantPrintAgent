# Restaurant Print Agent

A completely silent background service that enables web applications to print raw thermal receipt/KOT commands directly to local physical printers via Windows spooler without any browser popups or prompts.

## For Clients / End Users

**1. Download the Agent**
?? [Download RestaurantPrintAgent.exe](https://github.com/Dharamraj82/RestaurantPrintAgent/raw/main/RestaurantPrintAgent.exe)

**2. How to Run**
Simply double-click the `RestaurantPrintAgent.exe` file. It runs **100% silently** in the background. You will not see a window appear, but the agent will instantly start listening for print jobs from the POS website.

**3. Set to Auto-Start on Boot (Recommended)**
If you want the agent to automatically start whenever you turn on the computer:
1. Press `Windows Key + R` to open the Run dialog.
2. Type `shell:startup` and hit Enter. This opens the Startup folder.
3. Copy your `RestaurantPrintAgent.exe` file (or create a shortcut to it) and paste it into this folder.
4. The agent will now automatically run silently in the background every time Windows starts.

**4. Configuring Printers on the POS Website**
1. Open the POS Web Application.
2. Go to the **Settings** section in the sidebar.
3. Click on the **Hardware Printers** tab.
4. Select your actual physical thermal printers (e.g., EPSON TM-T88V, POS-58, etc.) from the dropdowns for both the Bill Printer and the Kitchen (KOT) Printer.
5. Click **Save Printers**.

---

## For Developers

This project uses `node-thermal-printer` under the hood, bundled via `pkg`, and wrapped in a C# executable to ensure absolute silence and no visible CMD window.

### Prerequisites
* Node.js (v18+)
* .NET Framework (for the `csc.exe` C# compiler, built into Windows)

### How to Compile from Source
If you make changes to the source code (e.g., `src/printer.ts`), you can recompile the final executable using the built-in NPM script.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Build the silent executable:
   ```bash
   npm run package
   ```
   *Note: This command runs TypeScript compilation, bundles the node app via `pkg` into an intermediate `AgentCore.exe`, compiles the C# Wrapper that embeds the core, generates the final `RestaurantPrintAgent.exe`, and cleans up intermediate files automatically.*
