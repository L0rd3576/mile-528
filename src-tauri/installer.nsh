; Windows knows an installed app by its name, so after a name change the installer would leave the old one beside the new one.
; This removes installs of this same program under any other name. The user's data is not touched.
!macro NSIS_HOOK_POSTINSTALL
  StrCpy $R0 0
  ${Do}
    EnumRegKey $R1 HKCU "${MANUKEY}" $R0
    ${If} $R1 == ""
      ${Break}
    ${EndIf}
    IntOp $R0 $R0 + 1
    ReadRegStr $R2 HKCU "${WINDOWSUNINSTKEY}\$R1" "UninstallString"
    ReadRegStr $R3 HKCU "${WINDOWSUNINSTKEY}\$R1" "MainBinaryName"
    ReadRegStr $R4 HKCU "${WINDOWSUNINSTKEY}\$R1" "InstallLocation"
    ${If} $R1 != "${PRODUCTNAME}"
    ${AndIf} $R2 != ""
    ${AndIf} $R3 == "${MAINBINARYNAME}.exe"
    ${AndIf} $R4 != "$\"$INSTDIR$\""
      ExecWait "$R2 /S"
    ${EndIf}
  ${Loop}
!macroend
