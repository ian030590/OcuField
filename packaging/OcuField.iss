[Setup]
AppId={{BFEA615D-E2EB-47AF-B1C3-CDE1075CD74B}
AppName=OcuField
AppVersion={#Version}
DefaultDirName={localappdata}\Programs\OcuField
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
LicenseFile=..\LICENSE
OutputDir=..\dist
OutputBaseFilename=OcuField-Setup-{#Version}-windows-x64
UninstallDisplayIcon={app}\OcuField.exe

[Files]
Source: "..\dist\OcuField.exe"; DestDir: "{app}"

[Icons]
Name: "{autoprograms}\OcuField"; Filename: "{app}\OcuField.exe"
