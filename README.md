# OcuField

OcuField 是以 Tauri 2 開發的離線周邊視野訓練桌面程式。設定頁可獨立選擇評估與訓練項目。開始前請先輸入螢幕的實際尺寸及觀看距離。

## 下載與安裝

請在專案的 GitHub Releases 選擇對應平台的檔案。多數 Windows 使用者建議選擇 Setup 安裝版。

| 平台 | 發佈檔案 | 使用方式 |
| --- | --- | --- |
| Windows x64 安裝版 | `OcuField-Setup-<version>-windows-x64.exe` | 執行 NSIS 安裝程式，依畫面閱讀授權條款。安裝至目前使用者帳戶，無須系統管理員權限。安裝後可從「開始」功能表啟動，或從 Windows「設定」解除安裝。 |
| Windows x64 免安裝版 | `OcuField.exe` | 備妥 WebView2 Runtime 後直接執行。 |
| macOS arm64 | `OcuField-<version>-macos-arm64.dmg` | 開啟磁碟映像檔，將 `OcuField.app` 拖到 `Applications`。建置時僅對應用程式進行 ad-hoc 簽章。 |
| Linux amd64 | `ocufield_<version>_amd64.deb` | 安裝此 Debian 套件後，可用 `ocufield` 指令啟動。 |
| 所有平台 | `SHA256SUMS`、`LICENSE` | 前者列出各發佈檔案的 SHA-256 校驗值，後者是授權全文。 |

## 資料存放位置

| 平台 | 設定檔 |
| --- | --- |
| Windows | `%APPDATA%\OcuField\config.json` |
| macOS | `~/Library/Application Support/OcuField/config.json` |
| Linux | `$XDG_CONFIG_HOME/OcuField/config.json`，環境變數未設定或為空時使用 `~/.config/OcuField/config.json` |

CSV 預設匯出至使用者的下載資料夾。Windows 使用系統指定的位置，macOS 使用 `~/Downloads`，Linux 優先採用 `xdg-user-dir DOWNLOAD` 的結果，無法取得時使用 `~/Downloads`。也可在結果畫面另選 CSV 資料夾或 JSON 檔案的儲存位置。

## 從原始碼執行與建置

請準備 Node.js、npm、穩定版 Rust 及平台建置工具。Windows 需要 Microsoft C++ Build Tools 與 WebView2 Runtime，macOS 需要 Xcode Command Line Tools，Linux 需要 WebKitGTK 4.1 與 GTK 3 開發套件。Ubuntu 套件清單見發佈工作流程。

```sh
npm ci
npm run dev
npm run test:ci
npm run build
```

安裝檔位於 `src-tauri/target/release/bundle/`。Windows 免安裝執行檔位於 `src-tauri/target/release/ocufield.exe`。

## 離線執行與顯示檢查

設定、音效、圖形及報表均於本機處理。介面使用系統字型及隨程式封裝的檔案，透過 Tauri IPC 存取設定與匯出檔案。受試者代號僅用於該次工作階段與報表。

測驗開始前會檢查全螢幕大小及黑白像素圖樣。檢查失敗時會返回設定。刺激呈現以影格計數，超時的刺激會作廢並重試；持續時序異常時會停止施測。

## 授權

OcuField 採用 AGPL-3.0-only，全文見 [LICENSE](LICENSE)。
