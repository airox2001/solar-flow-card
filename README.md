# Total Solar Card

[![Release](https://img.shields.io/github/v/release/airox2001/total-solar-card)](https://github.com/airox2001/total-solar-card/releases)
[![License: MIT](https://img.shields.io/github/license/airox2001/total-solar-card)](LICENSE)

An animated Home Assistant card that shows where your home's power comes from and where it goes:
**sun, grid, battery and house**, with live weather, the appliances that are running,
and **what the solar panels are saving you and the grid is costing you, in € per hour**.

![Total Solar Card at midday: solar power the house and charges the battery](images/total-solar-day.png)

> **Renamed in 2.0.0.** Until 1.2.0 this card was called *Solar Flow Card*, with the file `casa-energia-card.js`
> and the type `custom:casa-energia-card`. That old type still works: the card registers it as an alias,
> so dashboards made with an older version keep working without changes.

*Italiano più sotto ⬇️*

## What it shows

- **Animated power flows** between sun, grid, inverter, battery and house: the dots move faster when more power flows
- **House power**, split between solar (through the inverter) and grid
- **Battery** level, charging or discharging power, capacity and time to full
- **Live weather**: animated sky (sun, clouds, rain, snow, fog, storm, stars at night), temperature with a frosty thermometer below 5°, wind speed and direction with a spinning turbine
- **Clock and date**, and the moon instead of the sun at night
- **Appliances** that are using power, sorted by watts, plus *Altro* (everything else)
- **€ boxes**: the green *risparmio* box shows what solar is saving you right now, the red *spesa* box what the grid is costing you right now, each with an optional total

The labels on the card are in **Italian**.

## Day and night

After sunset (from `sun.sun`, which Home Assistant has by default) and with no solar power, the sun becomes the moon.
With a `weather` entity the sky follows the forecast: here a clear night, with the house running on the grid.

![Total Solar Card at night: the house runs on the grid](images/total-solar-night.png)

## Installation

**Home Assistant Marketplace (2026.11 and newer):** Settings → Marketplace → **Add from link** with
`https://github.com/airox2001/total-solar-card` (type: Dashboard), then install *Total Solar Card*.

**HACS (2026.10 and older):** HACS → ⋮ → Custom repositories → `https://github.com/airox2001/total-solar-card`, category **Dashboard**, then install *Total Solar Card*.

**Manual:** copy `total-solar-card.js` to `/config/www/` and add the resource `/local/total-solar-card.js` (JavaScript module) in Settings → Dashboards → Resources.

### Upgrading from 1.2.0 (Solar Flow Card)

- Your cards with `type: custom:casa-energia-card` keep working: you do not need to edit them.
- Load **only one** of the two files as a resource. With a manual install, change the resource
  `/local/casa-energia-card.js` to `/local/total-solar-card.js`.
- If you added the old link `https://github.com/airox2001/solar-flow-card` to HACS, GitHub forwards it to the new address.
  If HACS does not show the update, remove the old custom repository and add the new link.

## Configuration

The card is set up in YAML. In a dashboard: Add card → Manual, then paste:

```yaml
type: custom:total-solar-card
pv: sensor.pv_power                       # required: solar power (W)
load: sensor.inverter_load_power          # required: power the inverter gives the house (W)
grid: sensor.grid_power                   # power taken from the grid (W)
battery_soc: sensor.battery_soc           # %
battery_charge: sensor.battery_charge_power         # W
battery_discharge: sensor.battery_discharge_power   # W
weather: weather.home
daily_production: sensor.pv_energy_today  # kWh
price: 0.30                               # price per kWh: turns on the € boxes
grid_cost_total: sensor.grid_cost_today   # optional
savings_total: sensor.solar_savings_today # optional
appliances:
  - entity: sensor.washing_machine_power
    name: Lavatrice
    icon: mdi:washing-machine
  - entity: sensor.dishwasher_power
    name: Lavastoviglie
    icon: mdi:dishwasher
```

The house total is `load + grid`.

### Options

| Option | Default | Meaning |
|---|---|---|
| `pv` | required | Solar power sensor (W) |
| `load` | required | Power the inverter delivers to the house (W) |
| `grid` | — | Power taken from the grid (W) |
| `grid_name` | `Enel` | Name of your grid supplier shown on the card |
| `battery_soc` | — | Battery level (%) |
| `battery_charge` / `battery_discharge` | — | Battery charge and discharge power (W, both positive) |
| `battery_power` | — | Instead of the two above: one sensor, negative = charging, positive = discharging |
| `battery_capacity` | — | Sensor with the battery capacity (kWh) |
| `charge_time` | — | Entity whose state is shown as the time to 100 % |
| `daily_production` | — | Solar energy produced today (kWh) |
| `weather` | — | `weather` entity: condition, animated sky and temperature |
| `temperature` | — | Temperature sensor, used instead of the weather temperature |
| `wind_speed` / `wind_direction` | — | Wind speed (km/h or m/s) and direction (degrees or N, NE, …) |
| `price` / `price_entity` | — | Price per kWh, as a number or an entity (`price_entity` wins). Turns on the € boxes |
| `currency` | `€` | Currency symbol |
| `grid_cost_total` | — | Sensor shown under the red box as today's grid cost |
| `savings_total` | — | Sensor shown under the green box as the solar savings total |
| `appliances` | `[]` | Power sensors shown under the house: `entity`, `name`, `icon` |
| `appliance_min_w` | `5` | Appliances below this many watts are hidden |
| `row_size` | `7` | Appliances per row; a second row appears when needed |
| `max_appliances` | `row_size × 2` | Most appliances shown (never fewer than `row_size × 2`) |
| `show_other` | `true` | Show *Altro*: house total minus the listed appliances |

### Full example

A battery with one power sensor, prices from an entity, wind and a second row of appliances:

```yaml
type: custom:total-solar-card
pv: sensor.inverter_pv_power
load: sensor.inverter_load_power
grid: sensor.grid_import_power
grid_name: Grid
battery_soc: sensor.battery_level
battery_power: sensor.battery_power        # negative = charging
battery_capacity: sensor.battery_capacity
charge_time: sensor.battery_time_to_full
daily_production: sensor.pv_energy_today
weather: weather.home
temperature: sensor.outdoor_temperature
wind_speed: sensor.wind_speed
wind_direction: sensor.wind_direction
price_entity: input_number.energy_price
currency: €
grid_cost_total: sensor.grid_cost_today
savings_total: sensor.solar_savings_total
row_size: 6
appliance_min_w: 10
appliances:
  - entity: sensor.washing_machine_power
    name: Washer
    icon: mdi:washing-machine
  - entity: sensor.dishwasher_power
    name: Dishwasher
    icon: mdi:dishwasher
  - entity: sensor.fridge_power
    name: Fridge
    icon: mdi:fridge
  - entity: sensor.oven_power
    name: Oven
    icon: mdi:stove
  - entity: sensor.heat_pump_power
    name: Heat pump
    icon: mdi:heat-pump
```

## Good to know

- **How the € boxes work:** *spesa* = grid watts ÷ 1000 × price, per hour.
  *risparmio* = watts the inverter gives the house ÷ 1000 × price, per hour, while the house is not taking power from the grid.
- A flow starts moving from 15 W. *Altro* appears when the rest of the house uses at least 10 W.
- The card fills the whole width of a sections dashboard and keeps a 5 : 3 shape; a second row of appliances goes below it.
- card-mod styles are kept when the card redraws.

---

## Italiano

Scheda animata per Home Assistant che mostra da dove arriva la corrente di casa e dove va: **sole, rete, batteria e casa**,
con il meteo dal vivo, gli elettrodomestici accesi e quanto ti fa risparmiare il fotovoltaico (o ti costa la rete) in € all'ora.

**Nome nuovo dalla 2.0.0:** fino alla 1.2.0 si chiamava *Solar Flow Card* (file `casa-energia-card.js`).
Il vecchio `type: custom:casa-energia-card` funziona ancora, quindi le plance già fatte non vanno toccate.
Per le schede nuove usa `type: custom:total-solar-card`.

**Installazione:** Impostazioni → Marketplace → **Add from link** con `https://github.com/airox2001/total-solar-card` (tipo: Dashboard).
Con HACS (Home Assistant 2026.10 e precedenti): HACS → ⋮ → Repository personalizzati, stesso link, categoria **Dashboard**.
A mano: copia `total-solar-card.js` in `/config/www/` e aggiungi la risorsa `/local/total-solar-card.js` (modulo JavaScript).
Tieni caricato **un solo** file: se avevi `/local/casa-energia-card.js`, sostituiscilo.

**Configurazione:** nella dashboard Aggiungi scheda → Manuale, poi incolla:

```yaml
type: custom:total-solar-card
pv: sensor.potenza_fotovoltaico
load: sensor.potenza_inverter_casa
grid: sensor.potenza_rete
battery_soc: sensor.batteria
weather: weather.casa
price: 0.30
```

## License

MIT
