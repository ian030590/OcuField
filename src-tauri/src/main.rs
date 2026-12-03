#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::{
  fs,
  io::{self, Write},
  path::{Path, PathBuf},
  process::Command,
};
use tauri_plugin_dialog::DialogExt;

fn config_file(os: &str, home: &Path, appdata: Option<PathBuf>, xdg: Option<PathBuf>) -> io::Result<PathBuf> {
  let base = match os {
    "windows" => appdata.ok_or_else(|| io::Error::other("缺少 APPDATA"))?,
    "macos" => home.join("Library/Application Support"),
    _ => xdg
      .filter(|path| !path.as_os_str().is_empty())
      .unwrap_or_else(|| home.join(".config")),
  };
  Ok(base.join("OcuField/config.json"))
}
fn config_path() -> io::Result<PathBuf> {
  config_file(
    std::env::consts::OS,
    &home()?,
    std::env::var_os("APPDATA").map(Into::into),
    std::env::var_os("XDG_CONFIG_HOME").map(Into::into),
  )
}
fn home() -> io::Result<PathBuf> {
  dirs::home_dir().ok_or_else(|| io::Error::other("無法取得使用者資料夾"))
}
fn download_dir(os: &str, home: &Path, known: Option<PathBuf>) -> io::Result<PathBuf> {
  match os {
    "windows" => known.ok_or_else(|| io::Error::other("無法取得下載資料夾")),
    "linux" => Ok(
      known
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join("Downloads")),
    ),
    _ => Ok(home.join("Downloads")),
  }
}
fn downloads() -> io::Result<PathBuf> {
  let os = std::env::consts::OS;
  let known = if os == "linux" {
    Command::new("xdg-user-dir")
      .arg("DOWNLOAD")
      .output()
      .ok()
      .filter(|output| output.status.success())
      .and_then(|output| String::from_utf8(output.stdout).ok())
      .map(|directory| PathBuf::from(directory.trim()))
  } else {
    dirs::download_dir()
  };
  download_dir(os, &home()?, known)
}
fn atomic(path: &Path, data: &[u8], replace: bool) -> io::Result<()> {
  let mut temp =
    tempfile::NamedTempFile::new_in(path.parent().ok_or_else(|| io::Error::other("無效的路徑"))?)?;
  temp.write_all(data)?;
  temp.as_file().sync_all()?;
  if replace {
    temp.persist(path)?;
  } else if let Err(error) = temp.persist_noclobber(path) {
    if error.error.kind() != io::ErrorKind::AlreadyExists || fs::read(path)? != data {
      return Err(error.error);
    }
  }
  Ok(())
}
#[tauri::command]
fn load_config() -> Result<Option<serde_json::Value>, String> {
  match fs::read(config_path().map_err(|error| error.to_string())?) {
    Ok(data) => serde_json::from_slice(&data)
      .map(Some)
      .map_err(|error| error.to_string()),
    Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
    Err(error) => Err(error.to_string()),
  }
}
#[tauri::command]
fn save_config(config: serde_json::Value) -> Result<(), String> {
  let path = config_path().map_err(|error| error.to_string())?;
  fs::create_dir_all(path.parent().unwrap())
    .and_then(|_| atomic(&path, config.to_string().as_bytes(), true))
    .map_err(|error| error.to_string())
}
#[tauri::command]
async fn write_csvs(
  app: tauri::AppHandle,
  prefix: String,
  raw: String,
  stats: String,
  pick: bool,
) -> Result<bool, String> {
  if prefix.len() != 24
    || !prefix.bytes().enumerate().all(|(index, byte)| match index {
      8 | 15 => byte == b'-',
      16..=22 => byte == b"Subtest"[index - 16],
      23 => (b'1'..=b'3').contains(&byte),
      _ => byte.is_ascii_digit(),
    })
  {
    return Err("無效的檔名".into());
  }
  let mut dir = downloads().map_err(|error| error.to_string())?;
  if pick {
    let Some(path) = app.dialog().file().set_directory(&dir).blocking_pick_folder() else {
      return Ok(false);
    };
    dir = path.into_path().map_err(|error| error.to_string())?;
  }
  fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
  for (suffix, content) in [("原始分數", raw), ("統計成績", stats)] {
    atomic(
      &dir.join(format!("{prefix}-{suffix}.csv")),
      content.as_bytes(),
      false,
    )
    .map_err(|error| error.to_string())?
  }
  Ok(true)
}
#[tauri::command]
async fn write_json(app: tauri::AppHandle, day: String, content: String) -> Result<bool, String> {
  if !day.bytes().all(|c| c.is_ascii_digit() || c == b'-') {
    return Err("無效日期".into());
  }
  let Some(path) = app
    .dialog()
    .file()
    .set_directory(downloads().map_err(|error| error.to_string())?)
    .set_file_name(format!("peripheral_clinical_data_{day}.json"))
    .add_filter("JSON", &["json"])
    .blocking_save_file()
  else {
    return Ok(false);
  };
  atomic(
    &path.into_path().map_err(|error| error.to_string())?,
    content.as_bytes(),
    true,
  )
  .map_err(|error| error.to_string())?;
  Ok(true)
}
#[tauri::command]
fn monitor(window: tauri::Window) -> Result<(u32, u32), String> {
  let monitor = window
    .current_monitor()
    .map_err(|error| error.to_string())?
    .ok_or("無法辨識已校準的螢幕")?;
  Ok((monitor.size().width, monitor.size().height))
}
#[tauri::command]
fn fullscreen(window: tauri::Window, enabled: bool) -> Result<(), String> {
  window.set_fullscreen(enabled).map_err(|error| error.to_string())
}
#[tauri::command]
fn center_pointer(window: tauri::Window) -> Result<(), String> {
  let size = window.inner_size().map_err(|error| error.to_string())?;
  window
    .set_cursor_position(tauri::PhysicalPosition::new(
      size.width as i32 / 2,
      size.height as i32 / 2,
    ))
    .map_err(|error| error.to_string())
}
#[tauri::command]
fn nominal_refresh(window: tauri::Window) -> Result<Option<u32>, String> {
  #[cfg(windows)]
  {
    use windows_sys::Win32::Graphics::Gdi::{EnumDisplaySettingsW, DEVMODEW, ENUM_CURRENT_SETTINGS};
    let monitor = window
      .current_monitor()
      .map_err(|error| error.to_string())?
      .ok_or("無法辨識已校準的螢幕")?;
    let device: Vec<u16> = monitor
      .name()
      .ok_or("無法辨識已校準的螢幕")?
      .encode_utf16()
      .chain(Some(0))
      .collect();
    let mut mode: DEVMODEW = unsafe { std::mem::zeroed() };
    mode.dmSize = std::mem::size_of::<DEVMODEW>() as u16;
    if unsafe { EnumDisplaySettingsW(device.as_ptr(), ENUM_CURRENT_SETTINGS, &mut mode) } == 0
      || mode.dmDisplayFrequency <= 1
    {
      return Err("無法取得目前螢幕的標稱更新率。".into());
    }
    Ok(Some(mode.dmDisplayFrequency))
  }
  #[cfg(not(windows))]
  {
    let _ = window;
    Ok(None)
  }
}
fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .invoke_handler(tauri::generate_handler![
      load_config,
      save_config,
      write_csvs,
      write_json,
      monitor,
      fullscreen,
      center_pointer,
      nominal_refresh
    ])
    .run(tauri::generate_context!())
    .expect("無法啟動 OcuField");
}
#[cfg(test)]
mod tests {
  use super::*;
  #[test]
  fn paths() {
    let h = Path::new("/user");
    for (os, base) in [
      ("windows", "/app"),
      ("linux", "/xdg"),
      ("macos", "/user/Library/Application Support"),
    ] {
      assert_eq!(
        config_file(os, h, Some("/app".into()), Some("/xdg".into())).unwrap(),
        Path::new(base).join("OcuField/config.json")
      );
    }
    assert_eq!(
      config_file("linux", h, None, None).unwrap(),
      h.join(".config/OcuField/config.json")
    );
    assert_eq!(
      download_dir("linux", h, Some("relative".into())).unwrap(),
      h.join("Downloads")
    );
    assert_eq!(
      download_dir("linux", h, Some(std::env::temp_dir())).unwrap(),
      std::env::temp_dir()
    );
    assert!(download_dir("windows", h, None).is_err());
  }
}
