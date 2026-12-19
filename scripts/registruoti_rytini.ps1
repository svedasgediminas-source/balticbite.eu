# BalticBite likuciu atnaujinimas: Windows uzduociu planuokle (kasdien 06:00 ir 17:00, ir savaitgali; praleista – kai tik imanoma).
# Paleisti viena karta (PowerShell, be administratoriaus teisiu):  powershell -ExecutionPolicy Bypass -File scripts\registruoti_rytini.ps1
# Is anksto: %USERPROFILE%\.balticbite\luckytackle_srautas.txt su Lucky Tackle XML srauto adresu (vienoje eiluteje).
$ErrorActionPreference = 'Stop'
$py = (& py -c "import sys;print(sys.executable)").Trim()
$script = Join-Path $env:USERPROFILE 'balticbite.eu-rytas\scripts\rytinis_atnaujinimas.py'
$action = New-ScheduledTaskAction -Execute $py -Argument "-I -B -X utf8 `"$script`"" -WorkingDirectory $env:USERPROFILE
$trigger = @((New-ScheduledTaskTrigger -Daily -At 06:00), (New-ScheduledTaskTrigger -Daily -At 17:00))  # 2026-12-20: du kartus per diena, kasdien
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName 'BalticBite likuciai 06-00' -Description 'Lucky Tackle srautas -> balticbite.eu likuciai (scripts/rytinis_atnaujinimas.py), saugiklis >20 %' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Get-ScheduledTask -TaskName 'BalticBite likuciai 06-00' | Select-Object TaskName, State
