# Navien NaviLink

Steuern und überwachen Sie Ihre Navien-Heizkessel und Warmwasserbereiter über die NaviLink-Cloud.

## Installation

Öffnen Sie in Gladys **Integrationen** und den Store für externe Integrationen, suchen Sie **Navien NaviLink** und klicken Sie auf **Installieren**. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **E-Mail** und **Passwort** Ihres NaviLink-App-Kontos;
- **Einheit Ihres Kontos**: die Einheit, in der die NaviLink-App Temperaturen anzeigt (Werte werden in °C umgerechnet);
- **Aktualisierungsintervall**: wie oft die Cloud gelesen wird (mindestens 60 s);
- **Adresse der Cloud-API**: nur ändern, wenn Navien für Ihre Region einen anderen Server angibt.

Speichern Sie und nutzen Sie **Verbindung testen**: Die Integration meldet, wie viele Geräte sie gefunden hat. Unter **Erkennung** fügen Sie sie hinzu.

## Geräte

Jedes Gerät erscheint als ein Gladys-Gerät: Ein/Aus, Zieltemperatur, Warmwassertemperatur, Brenner aktiv und Fehlercode.

## Szenen und Dashboards

- **Auslöser**: _Fehler gemeldet_ (ein Gerät meldet einen neuen Fehlercode, Variable `error_code`) und _Gerät offline_. Jeder löst einmal pro Änderung aus, nicht bei jeder Aktualisierung.
- **Aktionen**: _Zieltemperatur einstellen_ (30 bis 70 °C), _Gerät ein- oder ausschalten_ und _Daten aktualisieren_.
- **Widget** _Navien-Status_: Warmwassertemperatur und Verbindung jedes Geräts, mit Aktualisieren-Schaltfläche.

## Einschränkungen

Die Integration arbeitet nur über die Navien-Cloud (kein lokaler Modus): Sie benötigt Internet und Ihr NaviLink-Konto. Die Cloud-API ist nicht offiziell dokumentiert; nutzt Ihre Region einen anderen Server, tragen Sie ihn unter **Adresse der Cloud-API** ein.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-navien-navilink/issues).
