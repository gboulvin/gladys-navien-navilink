# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-03

### Added

- First version of the Navien NaviLink integration, created from the Gladys JavaScript template.
- Navien boilers and water heaters read through the NaviLink cloud: power, target temperature, hot water temperature, burner state and error code, each unit being one Gladys device. Power and target temperature can be commanded.
- Scene triggers `error_raised` and `device_offline`, scene actions `set_target_temperature`, `set_power` and `refresh`, and the `navien_status` dashboard widget.
- Configuration: NaviLink e-mail and password, account temperature unit, refresh interval, cloud API address, and a "Test the connection" button.
- Manifest texts and documentation in English, French, German and Spanish; new cover image.

### Removed

- The template demo devices (weather station, switch, light, plug, motion sensor, camera), the Open-Meteo driver and their manifest entries, tests and documentation.

### Changed

- `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

[Unreleased]: https://github.com/gboulvin/gladys-navien-navilink/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-navien-navilink/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-navien-navilink/releases/tag/v1.1.0
