# OcuField

OcuField 是以 Python、Tkinter 與 PsychoPy 開發的周邊視野訓練桌面程式。使用者可選擇處理速度、分散注意力或選擇性注意力項目，再進入說明、練習、正式測驗或訓練模式。程式完全離線執行，啟動時由 `run_ocufield.py` 封鎖對外網路連線、封包傳送與名稱查詢。

## 下載與安裝

請在專案的 GitHub Releases 選擇對應平台的檔案。多數 Windows 使用者建議選擇 Setup 安裝版。

| 平台 | 發佈檔案 | 使用方式 |
| --- | --- | --- |
| Windows x64 安裝版 | `OcuField-Setup-<version>-windows-x64.exe` | 執行 Inno Setup 安裝程式，依畫面閱讀授權條款。預設安裝在目前使用者的 `%LOCALAPPDATA%\Programs\OcuField`，無須系統管理員權限。安裝後可從「開始」功能表啟動，或從 Windows「設定」解除安裝。 |
| Windows x64 免安裝版 | `OcuField.exe` | 直接執行這個單一檔案即可。 |
| macOS arm64 | `OcuField-<version>-macos-arm64.dmg` | 開啟磁碟映像檔，將 `OcuField.app` 拖到 `Applications`。建置時僅對應用程式進行 ad-hoc 簽章。 |
| Linux amd64 | `ocufield_<version>_amd64.deb` | 安裝此 Debian 套件後，程式位於 `/opt/ocufield`，可用 `ocufield` 指令啟動。 |
| 所有平台 | `SHA256SUMS`、`LICENSE` | 前者列出各發佈檔案的 SHA-256 校驗值，後者是授權全文。 |

## 資料存放位置

| 平台 | 設定檔 |
| --- | --- |
| Windows | `%APPDATA%\OcuField\config.json` |
| macOS | `~/Library/Application Support/OcuField/config.json` |
| Linux | `$XDG_CONFIG_HOME/OcuField/config.json`，環境變數未設定或為空時使用 `~/.config/OcuField/config.json` |

CSV 預設匯出至使用者的下載資料夾。Windows 使用系統指定的位置，macOS 使用 `~/Downloads`，Linux 優先採用 `xdg-user-dir DOWNLOAD` 的結果，無法取得時使用 `~/Downloads`。也可在結果畫面另選 CSV 資料夾或 JSON 檔案的儲存位置。

## 從原始碼執行與建置

在專案根目錄使用 Python 3.10 執行 `python -m venv .venv`。Windows PowerShell 使用 `.\.venv\Scripts\Activate.ps1` 啟用虛擬環境，macOS 與 Linux 使用 `source .venv/bin/activate`。接著安裝鎖定版本的套件：

```sh
python -m pip install --no-deps -r requirements.lock
```

macOS arm64 另執行 `python -m pip install --no-deps macholib==1.16.3`。Linux CI 在 Ubuntu 22.04 安裝顯示與 wx 系統函式庫，並使用下列 wxPython 套件。系統套件清單見[發佈工作流程](.github/workflows/release.yml)。

```sh
wheel=wxpython-4.3.2+ubuntu2204-cp310-cp310-linux_x86_64.whl
hash=e53f28e2b96d000bcf7486be910668630bb8903715db270fd2b88d45a632bd66
extras=https://extras.wxpython.org/wxPython4/extras/linux/gtk3/ubuntu-22.04
release=https://github.com/wxWidgets/Phoenix/releases/download/wxPython-4.3.2
python -m pip install --no-deps "$extras/$wheel#sha256=$hash" ||
  python -m pip install --no-deps "$release/$wheel#sha256=$hash"
```

使用 `python run_ocufield.py` 啟動程式。執行測試請用 `python -m pytest tests`，Linux CI 使用 `xvfb-run -a python -m pytest tests`。

以下指令依序以 PyInstaller 建置程式，再製作安裝檔。請將 `<version>` 換成版本號碼。產物位於 `dist`。

| 平台 | 建置程式 | 製作安裝檔 |
| --- | --- | --- |
| Windows PowerShell | `.\build.ps1` | `ISCC "-DVersion=<version>" packaging/OcuField.iss` |
| macOS、Linux | `bash build.sh` | `bash packaging/installer.sh "<version>"` |

## 自我檢測

將 `OUTPUT_DIR` 換成檢測報告的輸出資料夾，依需要選擇一種方式：

```sh
python run_ocufield.py --self-test OUTPUT_DIR
python run_ocufield.py --self-test-visible OUTPUT_DIR
```

`--self-test` 使用模擬計時，`--self-test-visible` 在螢幕上檢查實際顯示時序。成功時會在輸出資料夾寫入 `selftest.json`，失敗時可查看 `selftest-error.txt`。

## 發佈

推送符合 `v*` 的 Git 標籤後，GitHub Actions 會建置 Windows、macOS 與 Linux 版本。各平台工作成功後，工作流程會建立或更新該標籤的 GitHub Release，並上傳發佈檔案。

## 授權

OcuField 採用 AGPL-3.0 授權，全文見 [LICENSE](LICENSE)。
