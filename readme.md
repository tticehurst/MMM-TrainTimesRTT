# A live train departure module making use of the RTT api

# To use this module you must make an account at https://api.rtt.io/ to get the required credentials for the api

#### Current status: **COMPLETE**

<BR />

## Install

- Change into your modules directory (Example):

  - `cd ~/MagicMirror/Modules`

- Clone the module into that folder:

  - `git clone https://github.com/tticehurst/MMM-TrainTimesRTT.git`

- Change into the new module directory:

  - `cd MMM-TrainTimesRTT`

- Install the required dependencies for the module:
  - `npm install`

## Config

| Option      | Description                                     | Example            |
| ----------- | ----------------------------------------------- | ------------------ |
| origin      | The station to get departures and arrivals from | `origin: "lds"`    |
| destination | Optional: only show services that also call at this station (CRS code) | `destination: "LAC"` |
| token       | Your refresh token for the RTT api              | `token: "abcd"`    |
| amount      | The amount of trains to display                 | `amount: 5`        |
| refreshTime | The minutes between each refresh                | `refreshTime: 5`   |
| boardType   | Show `"arrivals"` or `"departures"`             | `boardType: "departures"` |

## Example

#### Config

![example image](https://i.ibb.co/n7WrKnd/image.png)

#### Display

![example image](https://i.ibb.co/cQNKVgw/image.png)
