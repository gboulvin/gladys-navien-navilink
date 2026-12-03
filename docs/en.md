# Navien NaviLink

Control and monitor your Navien boilers and water heaters through the NaviLink cloud.

## Installation

In Gladys, open **Integrations**, then the external integrations store, search for **Navien NaviLink** and click **Install**. Wait for the container to start.

## Configuration

Open the **Configuration** tab and fill in:

- **E-mail** and **Password** of your NaviLink app account;
- **Unit of your account**: the unit the NaviLink app shows temperatures in (values are converted to °C);
- **Refresh interval**: how often the cloud is read (60 s minimum);
- **Cloud API address**: change it only if Navien gives your region another server.

Save, then use **Test the connection**: the integration tells how many units it found. Go to **Discovery** to add them.

## Devices

Each unit shows up as one device: power (on/off), target temperature, hot water temperature, burner active and error code.

## Scenes and dashboards

- **Triggers**: _Error reported_ (a unit reports a new error code, with the `error_code` variable) and _Unit offline_. Each fires once per change, not on every refresh.
- **Actions**: _Set the target temperature_ (30 to 70 °C), _Turn a unit on or off_ and _Refresh the data_.
- **Widget** _Navien status_: hot water temperature and connection of each unit, with a refresh button.

## Limits

The integration works through the Navien cloud only (no local mode): it needs an internet connection and your NaviLink account. The cloud API is not officially documented; if your region uses another server, set it in **Cloud API address**.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-navien-navilink/issues).
