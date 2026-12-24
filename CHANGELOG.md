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

## [1.1.0] - 2026-12-06

### Added

- First version of the IronOS integration for the Pinecil V2: tip temperature, writable setpoint, input voltage, handle temperature, power and status, read through a local Bluetooth bridge.
- Scene triggers `mode_changed` and `temperature_reached`, scene actions `set_setpoint` and `refresh`, and the `iron_status` dashboard widget.
- Manifest texts, messages and documentation in English, French, German and Spanish.
- A cover image drawn for the integration.

### Removed

- The demo devices, the Open-Meteo weather example and their manifest entries, tests and documentation.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1, no upgrade was available).

[Unreleased]: https://github.com/gboulvin/gladys-ironos/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-ironos/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-ironos/releases/tag/v1.1.0
