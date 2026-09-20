# S4H Chef report robot

Cel: automatyczne pobieranie dziennego raportu restauracji z S4H Chef, docelowo:

1. uruchom S4H Chef,
2. zaloguj albo użyj zapamiętanej sesji,
3. przejdź: Raporty > Raporty sprzedaży > Sprzedaż ogólna > Sprzedaż,
4. ustaw zakres dat,
5. pobierz dane,
6. drukuj > wybierz raport > podgląd,
7. eksportuj CSV do folderu,
8. przekaż plik do dashboardu.

## Co jest gotowe

- `config.example.json` - konfiguracja programu S4H Chef i folderów.
- `inspect-windows.ps1` - uruchamia S4H Chef i wypisuje widoczne okna/procesy.
- `watch-export-folder.ps1` - uruchamia S4H Chef, czeka na nowy CSV i kopiuje go do `data/restaurant-sales`.

## Pierwsze uruchomienie

W PowerShellu z folderu projektu:

```powershell
Copy-Item .\tools\s4h-report-robot\config.example.json .\tools\s4h-report-robot\config.json
.\tools\s4h-report-robot\inspect-windows.ps1
```

Po zalogowaniu do S4H uruchom `inspect-windows.ps1` jeszcze raz. Nazwa głównego okna przyda się do automatycznego klikania.

## Etap półautomatyczny

```powershell
.\tools\s4h-report-robot\watch-export-folder.ps1
```

Skrypt otworzy S4H Chef i będzie czekał, aż ręcznie wyeksportujesz CSV. Gdy plik pojawi się w folderze z konfiguracji, zostanie skopiowany do:

```text
data\restaurant-sales
```

## Czego brakuje do pełnej automatyzacji

Trzeba skalibrować elementy okna S4H:

- nazwa głównego okna po zalogowaniu,
- czy menu da się obsłużyć klawiaturą, np. `Alt+R`,
- czy okno wyboru raportu jest klasycznym oknem Windows,
- nazwa raportu z listy,
- domyślny folder eksportu CSV,
- czy logowanie wymaga kodu albo ręcznego potwierdzenia.

Po tym można dodać tryb `Run`, który wykona pełną ścieżkę bez ręcznego klikania.
