# Grafik Prosty

Statyczna aplikacja do wpisywania godzin pracy, liczenia godzin, podsumowań dla szefa i analizy kosztów dla managera.

## Jak uruchomić lokalnie

Otwórz plik `index.html` w przeglądarce.

Role są wybierane przez parametr w linku:

- `index.html?role=input` - osoba wpisująca godziny
- `index.html?role=owner` - dashboard dla wlasciciela ze stawkami i kosztami
- `index.html?role=boss` - stary link, nadal dziala i kieruje do trybu wlasciciela
- `index.html?role=manager` - pełny panel managera ze stawkami

## Co już działa

- uproszczone wpisywanie zmian: pracownik, data, start, koniec i notatka
- tworzenie planowanego grafiku pracy dla managera na podstawie godziny przyjscia
- podglad grafiku dla wlasciciela i pracownikow
- druk grafiku do PDF w formie tabeli: pracownicy w wierszach, dni miesiaca w kolumnach
- liczenie zmian przechodzących przez północ
- miesięczne podsumowanie dni pracy z możliwością rozwinięcia szczegółów pracowników
- dashboard z zakresem dat: dzien, tydzien, miesiac albo 3 miesiace
- panel stawek i norm miesięcznych
- koszt wynagrodzen widoczny w trybie managera i wlasciciela
- analiza norm, nadgodzin i kosztów
- mini wykres godzin i kosztow dzien po dniu
- raport Excel dla dnia, tygodnia albo miesiaca z arkuszami: podsumowanie, harmonogram oraz dni i wykres
- eksport JSON, import JSON i eksport CSV
- import godzin bezposrednio z plikow `.xlsx`, `.xls` albo `.csv`; aplikacja sama szuka arkusza z kolumnami `Pracownik`, `Data`, `Start`, `Koniec`, opcjonalnie `Stawka` i `Notatka`
- dane zapisywane lokalnie w przeglądarce

## Gdzie zapisują się dane

Bez konfiguracji Google Sheets dane zapisują się lokalnie w przeglądarce (`localStorage`). Po wklejeniu linku API w zakładce `Ustawienia` aplikacja zapisuje dane również do Google Sheets. Excel nie jest bazą danych tej aplikacji - służy tylko jako plik importu/eksportu.

## Udostępnienie linkiem bez własnego serwera

Samą aplikację można wrzucić jako statyczną stronę, np. na GitHub Pages, Netlify albo Cloudflare Pages. To nie wymaga utrzymywania własnego serwera.

Najprostszy wariant synchronizacji to Google Sheets. Instrukcja krok po kroku jest w pliku `WDROZENIE_GOOGLE_SHEETS.md`.

Ważne: role w linku są proste i wygodne, ale nie są pełnym zabezpieczeniem. Do prawdziwej ochrony stawek trzeba później dodać logowanie.
