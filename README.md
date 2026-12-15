# Solar Flow Card

An animated Home Assistant card that shows where your home's power comes from and where it goes:
**sun, grid, battery and house**, with live weather and the appliances that are running.
New in 1.2.0: **what the solar panels are saving you and what the grid is costing you, in € per hour**.

![Solar Flow Card on a sunny day](images/solar-flow-fv.png)

![Solar Flow Card in the evening, on the grid](images/solar-flow-grid.png)

*Italiano più sotto ⬇️*

## What it shows

- **Animated power flows** between sun, grid, inverter, battery and house: the dots move faster when more power flows
- **House power**, split between solar (through the inverter) and grid
- **Battery** level, charging or discharging power, capacity and time to full
- **Live weather**: animated sky (sun, clouds, rain, snow, fog, storm, stars at night), temperature with a frosty thermometer below 5°, wind speed and direction with a spinning turbine
- **Clock and date**, and the moon instead of the sun at night
- **Appliances** that are using power, sorted by watts, plus *Altro* (everything else)
- **€ boxes (new in 1.2.0)**: the green *risparmio* box shows what solar is saving you right now, the red *spesa* box what the grid is costing you right now, each with an optional total

The labels on the card are in **Italian**.

## Installation

**Home Assistant Marketplace (2026.11 and newer):** Settings → Marketplace, search for *Solar Flow Card* and install it.
If it is not in the catalog yet, use **Add from link** with `https://github.com/airox2001/solar-flow-card` (type: Dashboard).

**HACS (2026.10 and older):** HACS → ⋮ → Custom repositories → `https://github.com/airox2001/solar-flow-card`, category **Dashboard**.

**Manual:** copy `casa-energia-card.js` to `/config/www/` and add the resource `/local/casa-energia-card.js` (JavaScript module) in Settings → Dashboards → Resources.

## Configuration

```yaml
type: custom:casa-energia-card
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
| `price` / `price_entity` | — | Price per kWh, as a number or an entity. Turns on the € boxes |
| `currency` | `€` | Currency symbol |
| `grid_cost_total` | — | Sensor shown under the red box as today's grid cost |
| `savings_total` | — | Sensor shown under the green box as the solar savings total |
| `appliances` | `[]` | Power sensors shown under the house: `entity`, `name`, `icon` |
| `appliance_min_w` | `5` | Appliances below this many watts are hidden |
| `row_size` | `7` | Appliances per row; a second row appears when needed |
| `max_appliances` | `row_size × 2` | Most appliances shown |
| `show_other` | `true` | Show *Altro*: house total minus the listed appliances |

**How the € boxes work:** *spesa* = grid watts ÷ 1000 × price, per hour.
*risparmio* = watts the inverter gives the house ÷ 1000 × price, per hour, while the house is not taking power from the grid.

---

## Italiano

Scheda animata per Home Assistant che mostra da dove arriva la corrente di casa e dove va: **sole, rete, batteria e casa**,
con il meteo dal vivo e gli elettrodomestici accesi.

**Novità della 1.2.0:** il riquadro verde *risparmio* mostra quanto ti fa risparmiare il fotovoltaico in questo momento, in € all'ora,
e quello rosso *spesa* quanto ti costa la rete. Sotto ciascuno può comparire anche il totale.
Basta aggiungere `price` (prezzo al kWh) e, se vuoi, `grid_cost_total` e `savings_total`.

**Mostra:** flussi animati, potenza della casa divisa tra fotovoltaico e rete, batteria (livello, carica o scarica, tempo alla carica completa),
meteo animato con temperatura e vento, ora e data, luna di notte, elettrodomestici in funzione.

## License

MIT
