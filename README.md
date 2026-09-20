# Grafik Kino Gornik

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
- raport Excel dla dnia, tygodnia albo miesiaca z arkuszami: podsumowanie, restauracja oraz kino
- eksport JSON, import JSON i eksport CSV
- import godzin bezposrednio z plikow `.xlsx`, `.xls` albo `.csv`; aplikacja sama szuka arkusza z kolumnami `Pracownik`, `Data`, `Start`, `Koniec`, opcjonalnie `Stawka` i `Notatka`
- dane zapisywane lokalnie w przeglądarce

## Gdzie zapisują się dane

Bez konfiguracji Google Sheets dane zapisują się lokalnie w przeglądarce (`localStorage`). Po wklejeniu linku API w zakładce `Ustawienia` aplikacja zapisuje dane również do Google Sheets. Excel nie jest bazą danych tej aplikacji - służy tylko jako plik importu/eksportu.

## Kontrola pamięci i połączenia

- Pasek nad zakładkami pokazuje orientacyjny rozmiar pamięci lokalnej oraz bieżący stan połączenia/zapisu. Ostrzega od około 4 MiB względem punktu odniesienia 5 MiB. Pomiar uwzględnia klucze i wartości w UTF-16; nie jest gwarancją wolnego miejsca ani pomiarem limitu Google Sheets.
- Przy błędzie zapisu lokalnego aplikacja zachowuje dane w pamięci otwartej strony, pokazuje trwałe ostrzeżenie i próbuje ostrzec przed zamknięciem. Trzeba pobrać Eksport JSON lub uzyskać potwierdzenie zapisu w arkuszu.
- W Ustawieniach przycisk „Sprawdź połączenie” wykonuje sam odczyt, bez podmiany danych. Odczyt i wysyłanie mają limit czasu; błąd sieci nie usuwa adresu API.
- Zapisany adres API jest przechowywany lokalnie, dodatkowo w sesji i w adresie bieżącej strony. „Kopiuj link przywracający połączenie” pozwala zachować go niezależnie od pamięci przeglądarki. Zapisz ten link w zakładkach lub bezpiecznej notatce. Sam link nie jest kopią godzin i może zapewniać dostęp do arkusza — nie publikuj go.
- Puste pole nie usuwa konfiguracji. Do odłączenia służy osobny przycisk z potwierdzeniem. Po odłączeniu stara zakładka zawierająca `api=...` nadal może ponownie podłączyć arkusz.
- Korzystaj ze stałego adresu strony i profilu przeglądarki. Lokalny plik `file:` pod inną ścieżką może mieć inną pamięć; tryb prywatny i czyszczenie danych strony mogą usunąć dane lokalne. Kopia sesyjna nie zabezpiecza przed wyczyszczeniem całej pamięci przeglądarki.
- Zapisy do Google są kolejkowane w obrębie jednej karty. To nie rozwiązuje konfliktów jednoczesnej edycji na wielu urządzeniach. Skrypt w repozytorium zapisuje dane w porcjach po 45 000 znaków; aktualnej wersji wdrożonej u użytkownika nie da się potwierdzić z samych plików projektu.

Testy zabezpieczeń: `node --test tests/storage.test.cjs`.

## Udostępnienie linkiem bez własnego serwera

Samą aplikację można wrzucić jako statyczną stronę, np. na GitHub Pages, Netlify albo Cloudflare Pages. To nie wymaga utrzymywania własnego serwera.

Najprostszy wariant synchronizacji to Google Sheets. Instrukcja krok po kroku jest w pliku `WDROZENIE_GOOGLE_SHEETS.md`.

Ważne: role w linku są proste i wygodne, ale nie są pełnym zabezpieczeniem. Do prawdziwej ochrony stawek trzeba później dodać logowanie.
