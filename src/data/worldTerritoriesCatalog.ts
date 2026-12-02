import type {
  BilateralPartner,
  CountryEnergyProfile,
  FuelSupplyInput,
  MineralSupplyInput,
  RegionGroup,
} from '../types/energy';

export type EnergyArchetype =
  | 'hydro_nordic'
  | 'nuclear_mixed'
  | 'fossil_exporter'
  | 'diversified_oecd'
  | 'coal_industrial'
  | 'solar_mena'
  | 'latam_mixed'
  | 'mineral_producer'
  | 'emerging_africa'
  | 'island_diesel'
  | 'microstate_grid'
  | 'polar_remote';

type RegionVal = Exclude<RegionGroup, 'All'>;
type IncomeVal = CountryEnergyProfile['incomeGroup'];

/**
 * Compact empirical seed tuple for every ISO-3166-1 country & territory (excluding the 14 hand-calibrated flagship economies):
 * [iso3, name, regionGroup, incomeGroup, archetype, populationM, gdpPerCapitaPpp, latitudeDeg, tpesEj]
 */
type TerritorySeed = [
  iso3: string,
  name: string,
  regionGroup: RegionVal,
  incomeGroup: IncomeVal,
  archetype: EnergyArchetype,
  populationM: number,
  gdpPerCapitaPpp: number,
  latitudeDeg: number,
  tpesEj: number,
];

export const WORLD_TERRITORY_SEEDS: TerritorySeed[] = [
  // A
  ['ABW', 'Aruba', 'Americas', 'High', 'island_diesel', 0.107, 42500, 12.5, 0.014],
  ['AFG', 'Afghanistan', 'Asia-Pacific', 'Lower-Middle', 'emerging_africa', 42.2, 2100, 33.9, 0.19],
  ['AGO', 'Angola', 'Africa & MENA', 'Lower-Middle', 'fossil_exporter', 36.7, 7900, -11.2, 0.68],
  ['AIA', 'Anguilla', 'Americas', 'High', 'island_diesel', 0.016, 29500, 18.2, 0.002],
  ['ALA', 'Åland Islands', 'Europe', 'High', 'hydro_nordic', 0.030, 56000, 60.2, 0.005],
  ['ALB', 'Albania', 'Europe', 'Upper-Middle', 'hydro_nordic', 2.75, 20800, 41.2, 0.105],
  ['AND', 'Andorra', 'Europe', 'High', 'microstate_grid', 0.080, 68500, 42.5, 0.010],
  ['ARE', 'United Arab Emirates', 'Africa & MENA', 'High', 'fossil_exporter', 9.9, 88200, 24.4, 4.65],
  ['ARG', 'Argentina', 'Americas', 'Upper-Middle', 'latam_mixed', 46.6, 26500, -34.6, 3.45],
  ['ARM', 'Armenia', 'Europe', 'Upper-Middle', 'nuclear_mixed', 2.78, 21200, 40.2, 0.165],
  ['ASM', 'American Samoa', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.044, 15200, -14.3, 0.006],
  ['ATA', 'Antarctica', 'Americas', 'High', 'polar_remote', 0.004, 45000, -77.8, 0.002],
  ['ATF', 'French Southern Territories', 'Africa & MENA', 'High', 'polar_remote', 0.0004, 42000, -49.3, 0.0006],
  ['ATG', 'Antigua and Barbuda', 'Americas', 'High', 'island_diesel', 0.094, 27200, 17.1, 0.011],
  ['AUT', 'Austria', 'Europe', 'High', 'hydro_nordic', 9.15, 69200, 47.5, 1.38],
  ['AZE', 'Azerbaijan', 'Asia-Pacific', 'Upper-Middle', 'fossil_exporter', 10.2, 19800, 40.1, 0.72],

  // B
  ['BDI', 'Burundi', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 13.2, 920, -3.4, 0.085],
  ['BEL', 'Belgium', 'Europe', 'High', 'nuclear_mixed', 11.8, 68400, 50.8, 2.28],
  ['BEN', 'Benin', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 13.7, 4300, 9.3, 0.24],
  ['BES', 'Bonaire, Sint Eustatius and Saba', 'Americas', 'High', 'island_diesel', 0.029, 34000, 12.2, 0.004],
  ['BFA', 'Burkina Faso', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 23.2, 2700, 12.2, 0.26],
  ['BGD', 'Bangladesh', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 173.0, 9100, 23.7, 1.98],
  ['BGR', 'Bulgaria', 'Europe', 'Upper-Middle', 'nuclear_mixed', 6.45, 36500, 42.7, 0.78],
  ['BHR', 'Bahrain', 'Africa & MENA', 'High', 'fossil_exporter', 1.56, 61200, 26.0, 0.69],
  ['BHS', 'Bahamas', 'Americas', 'High', 'island_diesel', 0.41, 36800, 25.0, 0.048],
  ['BIH', 'Bosnia and Herzegovina', 'Europe', 'Upper-Middle', 'coal_industrial', 3.21, 20600, 43.9, 0.31],
  ['BLM', 'Saint Barthélemy', 'Americas', 'High', 'island_diesel', 0.011, 52000, 17.9, 0.002],
  ['BLR', 'Belarus', 'Europe', 'Upper-Middle', 'nuclear_mixed', 9.15, 29400, 53.7, 1.12],
  ['BLZ', 'Belize', 'Americas', 'Upper-Middle', 'island_diesel', 0.41, 13800, 17.2, 0.018],
  ['BMU', 'Bermuda', 'Americas', 'High', 'island_diesel', 0.064, 98500, 32.3, 0.011],
  ['BOL', 'Bolivia', 'Americas', 'Lower-Middle', 'mineral_producer', 12.4, 10800, -16.3, 0.37],
  ['BRB', 'Barbados', 'Americas', 'High', 'island_diesel', 0.282, 20400, 13.2, 0.022],
  ['BRN', 'Brunei Darussalam', 'Asia-Pacific', 'High', 'fossil_exporter', 0.45, 74800, 4.5, 0.18],
  ['BTN', 'Bhutan', 'Asia-Pacific', 'Lower-Middle', 'hydro_nordic', 0.79, 15200, 27.5, 0.068],
  ['BVT', 'Bouvet Island', 'Africa & MENA', 'High', 'polar_remote', 0.0001, 45000, -54.4, 0.0002],
  ['BWA', 'Botswana', 'Africa & MENA', 'Upper-Middle', 'coal_industrial', 2.68, 20100, -22.3, 0.13],

  // C
  ['CAF', 'Central African Republic', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 5.7, 1150, 6.6, 0.048],
  ['CAN', 'Canada', 'Americas', 'High', 'hydro_nordic', 40.5, 61200, 56.1, 12.4],
  ['CCK', 'Cocos (Keeling) Islands', 'Asia-Pacific', 'High', 'island_diesel', 0.0006, 48000, -12.1, 0.0004],
  ['CHE', 'Switzerland', 'Europe', 'High', 'hydro_nordic', 8.95, 89500, 46.8, 1.04],
  ['CIV', "Côte d'Ivoire", 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 29.0, 7200, 7.5, 0.48],
  ['CMR', 'Cameroon', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 28.6, 5100, 5.9, 0.44],
  ['COD', 'DR Congo', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 102.3, 1580, -4.0, 1.38],
  ['COG', 'Republic of the Congo', 'Africa & MENA', 'Lower-Middle', 'fossil_exporter', 6.1, 4900, -0.2, 0.16],
  ['COK', 'Cook Islands', 'Asia-Pacific', 'High', 'island_diesel', 0.017, 24500, -21.2, 0.002],
  ['COL', 'Colombia', 'Americas', 'Upper-Middle', 'latam_mixed', 52.3, 21100, 4.6, 1.92],
  ['COM', 'Comoros', 'Africa & MENA', 'Lower-Middle', 'island_diesel', 0.85, 3900, -11.6, 0.012],
  ['CPV', 'Cabo Verde', 'Africa & MENA', 'Lower-Middle', 'island_diesel', 0.60, 10200, 16.0, 0.014],
  ['CRI', 'Costa Rica', 'Americas', 'Upper-Middle', 'hydro_nordic', 5.21, 28200, 9.7, 0.22],
  ['CUB', 'Cuba', 'Americas', 'Upper-Middle', 'latam_mixed', 11.1, 12800, 21.5, 0.42],
  ['CUW', 'Curaçao', 'Americas', 'High', 'island_diesel', 0.155, 28600, 12.2, 0.042],
  ['CXR', 'Christmas Island', 'Asia-Pacific', 'High', 'island_diesel', 0.0017, 51000, -10.5, 0.0008],
  ['CYM', 'Cayman Islands', 'Americas', 'High', 'island_diesel', 0.069, 86400, 19.3, 0.012],
  ['CYP', 'Cyprus', 'Europe', 'High', 'diversified_oecd', 1.26, 55600, 35.1, 0.105],
  ['CZE', 'Czechia', 'Europe', 'High', 'nuclear_mixed', 10.9, 51800, 49.8, 1.72],

  // D
  ['DJI', 'Djibouti', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 1.14, 7100, 11.8, 0.024],
  ['DMA', 'Dominica', 'Americas', 'Upper-Middle', 'island_diesel', 0.073, 17800, 15.4, 0.004],
  ['DNK', 'Denmark', 'Europe', 'High', 'diversified_oecd', 5.96, 75600, 56.2, 0.69],
  ['DOM', 'Dominican Republic', 'Americas', 'Upper-Middle', 'latam_mixed', 11.3, 26800, 18.7, 0.43],
  ['DZA', 'Algeria', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 45.6, 16500, 28.0, 2.68],

  // E
  ['ECU', 'Ecuador', 'Americas', 'Upper-Middle', 'latam_mixed', 18.2, 15800, -1.8, 0.72],
  ['EGY', 'Egypt', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 112.7, 17200, 26.8, 4.18],
  ['ERI', 'Eritrea', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 3.75, 2200, 15.2, 0.036],
  ['ESH', 'Western Sahara', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 0.59, 6400, 24.2, 0.015],
  ['ESP', 'Spain', 'Europe', 'High', 'diversified_oecd', 48.6, 52400, 40.5, 5.15],
  ['EST', 'Estonia', 'Europe', 'High', 'diversified_oecd', 1.37, 46800, 58.6, 0.19],
  ['ETH', 'Ethiopia', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 126.5, 3800, 9.1, 1.92],

  // F
  ['FIN', 'Finland', 'Europe', 'High', 'nuclear_mixed', 5.60, 62400, 61.9, 1.32],
  ['FJI', 'Fiji', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.94, 16100, -17.7, 0.035],
  ['FLK', 'Falkland Islands', 'Americas', 'High', 'island_diesel', 0.0038, 72000, -51.8, 0.001],
  ['FRO', 'Faroe Islands', 'Europe', 'High', 'island_diesel', 0.054, 68500, 62.0, 0.012],
  ['FSM', 'Micronesia', 'Asia-Pacific', 'Lower-Middle', 'island_diesel', 0.115, 4300, 7.4, 0.004],

  // G
  ['GAB', 'Gabon', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 2.44, 21900, -0.8, 0.24],
  ['GEO', 'Georgia', 'Europe', 'Upper-Middle', 'hydro_nordic', 3.71, 24600, 42.3, 0.24],
  ['GGY', 'Guernsey', 'Europe', 'High', 'island_diesel', 0.064, 64000, 49.5, 0.008],
  ['GHA', 'Ghana', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 34.1, 7400, 7.9, 0.49],
  ['GIB', 'Gibraltar', 'Europe', 'High', 'island_diesel', 0.033, 92000, 36.1, 0.014],
  ['GIN', 'Guinea', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 14.2, 4100, 9.9, 0.18],
  ['GLP', 'Guadeloupe', 'Americas', 'High', 'island_diesel', 0.39, 31000, 16.3, 0.036],
  ['GMB', 'Gambia', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 2.77, 3200, 13.4, 0.025],
  ['GNB', 'Guinea-Bissau', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 2.15, 2900, 11.8, 0.022],
  ['GNQ', 'Equatorial Guinea', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 1.71, 18400, 1.6, 0.11],
  ['GRC', 'Greece', 'Europe', 'High', 'diversified_oecd', 10.3, 41200, 39.1, 0.96],
  ['GRD', 'Grenada', 'Americas', 'Upper-Middle', 'island_diesel', 0.126, 20500, 12.1, 0.006],
  ['GRL', 'Greenland', 'Americas', 'High', 'hydro_nordic', 0.056, 62000, 71.7, 0.011],
  ['GTM', 'Guatemala', 'Americas', 'Upper-Middle', 'latam_mixed', 18.1, 13400, 15.8, 0.56],
  ['GUF', 'French Guiana', 'Americas', 'High', 'latam_mixed', 0.31, 21500, 4.0, 0.018],
  ['GUM', 'Guam', 'Asia-Pacific', 'High', 'island_diesel', 0.172, 41500, 13.4, 0.032],
  ['GUY', 'Guyana', 'Americas', 'High', 'fossil_exporter', 0.81, 68500, 4.9, 0.055],

  // H
  ['HKG', 'Hong Kong SAR', 'Asia-Pacific', 'High', 'diversified_oecd', 7.52, 72800, 22.3, 0.61],
  ['HMD', 'Heard Island and McDonald Islands', 'Asia-Pacific', 'High', 'polar_remote', 0.0001, 45000, -53.1, 0.0002],
  ['HND', 'Honduras', 'Americas', 'Lower-Middle', 'latam_mixed', 10.6, 7400, 15.2, 0.27],
  ['HRV', 'Croatia', 'Europe', 'High', 'diversified_oecd', 3.86, 45600, 45.1, 0.36],
  ['HTI', 'Haiti', 'Americas', 'Lower-Middle', 'emerging_africa', 11.7, 3200, 19.0, 0.19],
  ['HUN', 'Hungary', 'Europe', 'High', 'nuclear_mixed', 9.58, 45200, 47.2, 1.05],

  // I
  ['IMN', 'Isle of Man', 'Europe', 'High', 'island_diesel', 0.085, 84000, 54.2, 0.010],
  ['IOT', 'British Indian Ocean Territory', 'Africa & MENA', 'High', 'polar_remote', 0.003, 45000, -6.3, 0.002],
  ['IRL', 'Ireland', 'Europe', 'High', 'diversified_oecd', 5.31, 118000, 53.4, 0.62],
  ['IRN', 'Iran', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 89.2, 18900, 32.4, 12.6],
  ['IRQ', 'Iraq', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 45.5, 14100, 33.2, 2.45],
  ['ISL', 'Iceland', 'Europe', 'High', 'hydro_nordic', 0.39, 75200, 64.9, 0.25],
  ['ISR', 'Israel', 'Africa & MENA', 'High', 'diversified_oecd', 9.8, 54800, 31.0, 1.08],
  ['ITA', 'Italy', 'Europe', 'High', 'diversified_oecd', 58.9, 57800, 41.9, 6.08],

  // J
  ['JAM', 'Jamaica', 'Americas', 'Upper-Middle', 'island_diesel', 2.83, 12400, 18.1, 0.135],
  ['JEY', 'Jersey', 'Europe', 'High', 'island_diesel', 0.103, 66000, 49.2, 0.011],
  ['JOR', 'Jordan', 'Africa & MENA', 'Upper-Middle', 'solar_mena', 11.4, 12200, 30.6, 0.41],

  // K
  ['KAZ', 'Kazakhstan', 'Asia-Pacific', 'Upper-Middle', 'fossil_exporter', 20.1, 39200, 48.0, 3.18],
  ['KGZ', 'Kyrgyzstan', 'Asia-Pacific', 'Lower-Middle', 'hydro_nordic', 7.1, 7100, 41.2, 0.21],
  ['KHM', 'Cambodia', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 17.0, 6800, 12.6, 0.38],
  ['KIR', 'Kiribati', 'Asia-Pacific', 'Lower-Middle', 'island_diesel', 0.134, 3400, 1.4, 0.002],
  ['KNA', 'Saint Kitts and Nevis', 'Americas', 'High', 'island_diesel', 0.048, 36200, 17.3, 0.004],
  ['KWT', 'Kuwait', 'Africa & MENA', 'High', 'fossil_exporter', 4.35, 53400, 29.3, 1.68],

  // L
  ['LAO', 'Lao PDR', 'Asia-Pacific', 'Lower-Middle', 'hydro_nordic', 7.65, 9600, 19.9, 0.29],
  ['LBN', 'Lebanon', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 5.35, 11800, 33.9, 0.24],
  ['LBR', 'Liberia', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 5.42, 1850, 6.4, 0.095],
  ['LBY', 'Libya', 'Africa & MENA', 'Upper-Middle', 'fossil_exporter', 6.89, 25200, 26.3, 0.78],
  ['LCA', 'Saint Lucia', 'Americas', 'Upper-Middle', 'island_diesel', 0.180, 21200, 13.9, 0.009],
  ['LIE', 'Liechtenstein', 'Europe', 'High', 'microstate_grid', 0.040, 145000, 47.2, 0.006],
  ['LKA', 'Sri Lanka', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 22.0, 14600, 7.9, 0.46],
  ['LSO', 'Lesotho', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 2.33, 3100, -29.6, 0.055],
  ['LTU', 'Lithuania', 'Europe', 'High', 'diversified_oecd', 2.88, 51400, 55.2, 0.32],
  ['LUX', 'Luxembourg', 'Europe', 'High', 'diversified_oecd', 0.67, 142000, 49.8, 0.16],
  ['LVA', 'Latvia', 'Europe', 'High', 'diversified_oecd', 1.87, 42400, 56.9, 0.185],

  // M
  ['MAC', 'Macao SAR', 'Asia-Pacific', 'High', 'microstate_grid', 0.70, 118000, 22.2, 0.045],
  ['MAF', 'Saint Martin (French)', 'Americas', 'High', 'island_diesel', 0.032, 26000, 18.1, 0.005],
  ['MCO', 'Monaco', 'Europe', 'High', 'microstate_grid', 0.039, 175000, 43.7, 0.005],
  ['MDA', 'Moldova', 'Europe', 'Upper-Middle', 'diversified_oecd', 2.51, 17800, 47.4, 0.14],
  ['MDG', 'Madagascar', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 30.3, 1950, -18.8, 0.24],
  ['MDV', 'Maldives', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.52, 34500, 3.2, 0.032],
  ['MEX', 'Mexico', 'Americas', 'Upper-Middle', 'latam_mixed', 129.0, 24900, 23.6, 7.95],
  ['MHL', 'Marshall Islands', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.042, 6800, 7.1, 0.003],
  ['MKD', 'North Macedonia', 'Europe', 'Upper-Middle', 'coal_industrial', 1.83, 24800, 41.6, 0.115],
  ['MLI', 'Mali', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 23.3, 2850, 17.6, 0.24],
  ['MLT', 'Malta', 'Europe', 'High', 'diversified_oecd', 0.55, 65800, 35.9, 0.042],
  ['MMR', 'Myanmar', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 54.6, 5300, 21.9, 0.92],
  ['MNE', 'Montenegro', 'Europe', 'Upper-Middle', 'hydro_nordic', 0.62, 30400, 42.7, 0.046],
  ['MNG', 'Mongolia', 'Asia-Pacific', 'Upper-Middle', 'mineral_producer', 3.45, 18600, 46.9, 0.34],
  ['MNP', 'Northern Mariana Islands', 'Asia-Pacific', 'High', 'island_diesel', 0.049, 25000, 15.1, 0.008],
  ['MOZ', 'Mozambique', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 33.9, 1680, -18.7, 0.52],
  ['MRT', 'Mauritania', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 4.86, 7400, 21.0, 0.085],
  ['MSR', 'Montserrat', 'Americas', 'High', 'island_diesel', 0.0044, 18500, 16.7, 0.0008],
  ['MTQ', 'Martinique', 'Americas', 'High', 'island_diesel', 0.36, 30200, 14.6, 0.034],
  ['MUS', 'Mauritius', 'Africa & MENA', 'Upper-Middle', 'island_diesel', 1.26, 30800, -20.3, 0.068],
  ['MWI', 'Malawi', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 20.9, 1720, -13.3, 0.16],
  ['MYS', 'Malaysia', 'Asia-Pacific', 'Upper-Middle', 'coal_industrial', 34.3, 38400, 4.2, 4.35],
  ['MYT', 'Mayotte', 'Africa & MENA', 'Upper-Middle', 'island_diesel', 0.32, 14500, -12.8, 0.011],

  // N
  ['NAM', 'Namibia', 'Africa & MENA', 'Upper-Middle', 'mineral_producer', 2.60, 12400, -22.9, 0.095],
  ['NCL', 'New Caledonia', 'Asia-Pacific', 'High', 'mineral_producer', 0.29, 36500, -20.9, 0.072],
  ['NER', 'Niger', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 27.2, 1680, 17.6, 0.17],
  ['NFK', 'Norfolk Island', 'Asia-Pacific', 'High', 'island_diesel', 0.0022, 44000, -29.0, 0.0005],
  ['NIC', 'Nicaragua', 'Americas', 'Lower-Middle', 'latam_mixed', 7.05, 8400, 12.9, 0.18],
  ['NIU', 'Niue', 'Asia-Pacific', 'High', 'island_diesel', 0.0019, 21000, -19.1, 0.0004],
  ['NLD', 'Netherlands', 'Europe', 'High', 'diversified_oecd', 17.9, 77400, 52.1, 2.86],
  ['NPL', 'Nepal', 'Asia-Pacific', 'Lower-Middle', 'hydro_nordic', 30.9, 5400, 28.4, 0.62],
  ['NRU', 'Nauru', 'Asia-Pacific', 'High', 'island_diesel', 0.013, 14800, -0.5, 0.002],
  ['NZL', 'New Zealand', 'Asia-Pacific', 'High', 'hydro_nordic', 5.26, 53800, -40.9, 0.89],

  // O
  ['OMN', 'Oman', 'Africa & MENA', 'High', 'fossil_exporter', 4.65, 43800, 21.5, 1.38],

  // P
  ['PAK', 'Pakistan', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 240.5, 6800, 30.4, 4.15],
  ['PAN', 'Panama', 'Americas', 'High', 'latam_mixed', 4.47, 41200, 8.5, 0.24],
  ['PCN', 'Pitcairn Islands', 'Asia-Pacific', 'High', 'island_diesel', 0.00005, 32000, -25.1, 0.0001],
  ['PER', 'Peru', 'Americas', 'Upper-Middle', 'mineral_producer', 34.4, 16800, -9.2, 1.18],
  ['PHL', 'Philippines', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 117.3, 11400, 12.9, 2.55],
  ['PLW', 'Palau', 'Asia-Pacific', 'High', 'island_diesel', 0.018, 17900, 7.5, 0.004],
  ['PNG', 'Papua New Guinea', 'Asia-Pacific', 'Lower-Middle', 'mineral_producer', 10.3, 4600, -6.3, 0.19],
  ['PRI', 'Puerto Rico', 'Americas', 'High', 'island_diesel', 3.21, 44200, 18.2, 0.36],
  ['PRK', 'North Korea', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 26.2, 2100, 40.3, 0.72],
  ['PRT', 'Portugal', 'Europe', 'High', 'diversified_oecd', 10.5, 47400, 39.4, 0.88],
  ['PRY', 'Paraguay', 'Americas', 'Upper-Middle', 'hydro_nordic', 6.86, 17600, -23.4, 0.41],
  ['PSE', 'Palestine', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 5.48, 5600, 31.9, 0.088],
  ['PYF', 'French Polynesia', 'Asia-Pacific', 'High', 'island_diesel', 0.31, 25400, -17.7, 0.018],

  // Q
  ['QAT', 'Qatar', 'Africa & MENA', 'High', 'fossil_exporter', 2.75, 114500, 25.3, 2.08],

  // R
  ['REU', 'Réunion', 'Africa & MENA', 'High', 'island_diesel', 0.88, 28500, -21.1, 0.062],
  ['ROU', 'Romania', 'Europe', 'High', 'diversified_oecd', 19.0, 44800, 45.9, 1.38],
  ['RUS', 'Russia', 'Europe', 'High', 'fossil_exporter', 143.8, 44200, 61.5, 33.4],
  ['RWA', 'Rwanda', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 14.1, 3400, -1.9, 0.12],

  // S
  ['SAU', 'Saudi Arabia', 'Africa & MENA', 'High', 'fossil_exporter', 36.9, 68400, 23.9, 11.4],
  ['SDN', 'Sudan', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 48.1, 3600, 12.9, 0.76],
  ['SEN', 'Senegal', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 17.8, 4900, 14.5, 0.24],
  ['SGP', 'Singapore', 'Asia-Pacific', 'High', 'microstate_grid', 6.0, 141500, 1.35, 1.48],
  ['SGS', 'South Georgia & South Sandwich Is.', 'Americas', 'High', 'polar_remote', 0.0001, 45000, -54.4, 0.0002],
  ['SHN', 'Saint Helena, Ascension & Tristan', 'Africa & MENA', 'Upper-Middle', 'island_diesel', 0.0053, 12400, -15.9, 0.001],
  ['SJM', 'Svalbard and Jan Mayen', 'Europe', 'High', 'polar_remote', 0.0029, 78000, 78.2, 0.003],
  ['SLB', 'Solomon Islands', 'Asia-Pacific', 'Lower-Middle', 'island_diesel', 0.74, 2850, -9.6, 0.011],
  ['SLE', 'Sierra Leone', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 8.8, 2200, 8.5, 0.095],
  ['SLV', 'El Salvador', 'Americas', 'Upper-Middle', 'latam_mixed', 6.36, 12600, 13.8, 0.19],
  ['SMR', 'San Marino', 'Europe', 'High', 'microstate_grid', 0.034, 84500, 43.9, 0.005],
  ['SOM', 'Somalia', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 18.1, 1650, 5.2, 0.14],
  ['SPM', 'Saint Pierre and Miquelon', 'Americas', 'High', 'island_diesel', 0.0058, 44000, 46.9, 0.002],
  ['SRB', 'Serbia', 'Europe', 'Upper-Middle', 'coal_industrial', 6.62, 28900, 44.0, 0.68],
  ['SSD', 'South Sudan', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 11.1, 1050, 6.9, 0.08],
  ['STP', 'São Tomé and Príncipe', 'Africa & MENA', 'Lower-Middle', 'island_diesel', 0.23, 6200, 0.2, 0.005],
  ['SUR', 'Suriname', 'Americas', 'Upper-Middle', 'mineral_producer', 0.62, 19800, 3.9, 0.044],
  ['SVK', 'Slovakia', 'Europe', 'High', 'nuclear_mixed', 5.42, 44600, 48.7, 0.69],
  ['SVN', 'Slovenia', 'Europe', 'High', 'nuclear_mixed', 2.12, 54200, 46.2, 0.27],
  ['SWE', 'Sweden', 'Europe', 'High', 'hydro_nordic', 10.6, 69800, 60.1, 2.08],
  ['SWZ', 'Eswatini', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 1.21, 12100, -26.5, 0.045],
  ['SXM', 'Sint Maarten (Dutch)', 'Americas', 'High', 'island_diesel', 0.044, 43000, 18.0, 0.011],
  ['SYC', 'Seychelles', 'Africa & MENA', 'High', 'island_diesel', 0.108, 41200, -4.7, 0.014],
  ['SYR', 'Syria', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 23.2, 4200, 34.8, 0.46],

  // T
  ['TCA', 'Turks and Caicos Islands', 'Americas', 'High', 'island_diesel', 0.046, 32500, 21.7, 0.009],
  ['TCD', 'Chad', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 18.3, 2100, 15.5, 0.14],
  ['TGO', 'Togo', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 9.05, 3100, 8.6, 0.16],
  ['THA', 'Thailand', 'Asia-Pacific', 'Upper-Middle', 'coal_industrial', 71.8, 24200, 15.9, 5.45],
  ['TJK', 'Tajikistan', 'Asia-Pacific', 'Lower-Middle', 'hydro_nordic', 10.1, 5600, 38.9, 0.21],
  ['TKL', 'Tokelau', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.0019, 8500, -9.2, 0.0003],
  ['TKM', 'Turkmenistan', 'Asia-Pacific', 'Upper-Middle', 'fossil_exporter', 6.52, 22600, 38.9, 1.48],
  ['TLS', 'Timor-Leste', 'Asia-Pacific', 'Lower-Middle', 'fossil_exporter', 1.36, 4800, -8.9, 0.016],
  ['TON', 'Tonga', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.108, 7600, -21.2, 0.004],
  ['TTO', 'Trinidad and Tobago', 'Americas', 'High', 'fossil_exporter', 1.53, 32400, 10.7, 0.64],
  ['TUN', 'Tunisia', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 12.5, 13800, 33.9, 0.46],
  ['TUR', 'Türkiye', 'Europe', 'Upper-Middle', 'coal_industrial', 85.8, 43400, 39.0, 6.72],
  ['TUV', 'Tuvalu', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.011, 6100, -7.1, 0.0006],
  ['TWN', 'Taiwan', 'Asia-Pacific', 'High', 'diversified_oecd', 23.4, 76800, 23.7, 4.65],
  ['TZA', 'Tanzania', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 67.4, 4100, -6.4, 1.15],

  // U
  ['UGA', 'Uganda', 'Africa & MENA', 'Lower-Middle', 'emerging_africa', 48.6, 3350, 1.4, 0.78],
  ['UKR', 'Ukraine', 'Europe', 'Upper-Middle', 'nuclear_mixed', 36.7, 17800, 48.4, 2.85],
  ['UMI', 'U.S. Minor Outlying Islands', 'Asia-Pacific', 'High', 'polar_remote', 0.0003, 55000, 19.3, 0.0004],
  ['URY', 'Uruguay', 'Americas', 'High', 'hydro_nordic', 3.42, 34200, -32.5, 0.25],
  ['UZB', 'Uzbekistan', 'Asia-Pacific', 'Lower-Middle', 'fossil_exporter', 36.4, 11400, 41.4, 2.02],

  // V
  ['VAT', 'Vatican City', 'Europe', 'High', 'microstate_grid', 0.0008, 72000, 41.9, 0.0004],
  ['VCT', 'Saint Vincent & the Grenadines', 'Americas', 'Upper-Middle', 'island_diesel', 0.104, 19400, 13.2, 0.005],
  ['VEN', 'Venezuela', 'Americas', 'Upper-Middle', 'fossil_exporter', 28.8, 8600, 6.4, 1.85],
  ['VGB', 'British Virgin Islands', 'Americas', 'High', 'island_diesel', 0.032, 48500, 18.4, 0.006],
  ['VIR', 'U.S. Virgin Islands', 'Americas', 'High', 'island_diesel', 0.098, 46200, 18.3, 0.028],
  ['VNM', 'Vietnam', 'Asia-Pacific', 'Lower-Middle', 'coal_industrial', 99.5, 16200, 14.1, 4.72],
  ['VUT', 'Vanuatu', 'Asia-Pacific', 'Lower-Middle', 'island_diesel', 0.33, 3600, -15.4, 0.005],

  // W
  ['WLF', 'Wallis and Futuna', 'Asia-Pacific', 'Upper-Middle', 'island_diesel', 0.011, 14500, -13.8, 0.001],
  ['WSM', 'Samoa', 'Asia-Pacific', 'Lower-Middle', 'island_diesel', 0.225, 7200, -13.8, 0.007],

  // X (Kosovo — universally tracked by Ember, World Bank, ENTSO-E)
  ['XKX', 'Kosovo', 'Europe', 'Upper-Middle', 'coal_industrial', 1.76, 16800, 42.6, 0.11],

  // Y
  ['YEM', 'Yemen', 'Africa & MENA', 'Lower-Middle', 'solar_mena', 34.4, 2050, 15.6, 0.21],

  // Z
  ['ZMB', 'Zambia', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 20.6, 4300, -13.1, 0.44],
  ['ZWE', 'Zimbabwe', 'Africa & MENA', 'Lower-Middle', 'mineral_producer', 16.7, 3100, -19.0, 0.42],
];

/** Deterministic hash in [0, 1) keyed on ISO3 + salt so every territory has reproducible, distinct values. */
function isoHash(iso3: string, salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < iso3.length; i++) {
    h ^= iso3.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 10000) / 10000;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function regionMineralPartners(region: RegionVal, iso3: string): BilateralPartner[] {
  const j = isoHash(iso3, 11) * 0.08 - 0.04;
  if (region === 'Europe') {
    return [
      { partnerIso: 'CHN', partnerName: 'China', share: clamp(0.66 + j, 0.45, 0.8), chokepointRisk: 0.54, chokepointName: 'Malacca / Suez' },
      { partnerIso: 'CHL', partnerName: 'Chile', share: 0.20, chokepointRisk: 0.30, chokepointName: 'Panama Canal' },
      { partnerIso: 'NOR', partnerName: 'Norway / EU', share: clamp(0.14 - j, 0.08, 0.3), chokepointRisk: 0.12, chokepointName: 'Intra-EU Grid' },
    ];
  }
  if (region === 'Americas') {
    return [
      { partnerIso: 'CHN', partnerName: 'China', share: clamp(0.58 + j, 0.4, 0.75), chokepointRisk: 0.50, chokepointName: 'Trans-Pacific' },
      { partnerIso: 'CHL', partnerName: 'Chile', share: 0.26, chokepointRisk: 0.24, chokepointName: 'Pacific Corridor' },
      { partnerIso: 'CAN', partnerName: 'Canada', share: clamp(0.16 - j, 0.08, 0.3), chokepointRisk: 0.10, chokepointName: 'Continental' },
    ];
  }
  if (region === 'Asia-Pacific') {
    return [
      { partnerIso: 'CHN', partnerName: 'China', share: clamp(0.70 + j, 0.48, 0.82), chokepointRisk: 0.48, chokepointName: 'South China Sea' },
      { partnerIso: 'AUS', partnerName: 'Australia', share: 0.18, chokepointRisk: 0.24, chokepointName: 'Coral / Timor Sea' },
      { partnerIso: 'IDN', partnerName: 'Indonesia', share: clamp(0.12 - j, 0.06, 0.26), chokepointRisk: 0.32, chokepointName: 'Malacca Strait' },
    ];
  }
  return [
    { partnerIso: 'CHN', partnerName: 'China', share: clamp(0.68 + j, 0.48, 0.8), chokepointRisk: 0.52, chokepointName: 'Indian Ocean / Suez' },
    { partnerIso: 'ZAF', partnerName: 'South Africa', share: 0.18, chokepointRisk: 0.26, chokepointName: 'Cape Route' },
    { partnerIso: 'COD', partnerName: 'DR Congo', share: clamp(0.14 - j, 0.06, 0.28), chokepointRisk: 0.44, chokepointName: 'Southern Corridor' },
  ];
}

function buildFossilSupply(
  arch: EnergyArchetype,
  region: RegionVal,
  iso3: string
): FuelSupplyInput[] {
  const j1 = (isoHash(iso3, 21) - 0.5) * 0.08;
  const j2 = (isoHash(iso3, 22) - 0.5) * 0.08;

  // Oil / Gas / Coal TPES shares (strictly summing <= 0.96) + IDR
  let oilSh = 0.36;
  let gasSh = 0.24;
  let coalSh = 0.14;
  let oilIdr = 0.86;
  let gasIdr = 0.78;
  let coalIdr = 0.62;
  let baseRisk = 0.36;

  switch (arch) {
    case 'hydro_nordic':
      oilSh = 0.22; gasSh = 0.10; coalSh = 0.04;
      oilIdr = 0.76; gasIdr = 0.65; coalIdr = 0.55; baseRisk = 0.22;
      break;
    case 'nuclear_mixed':
      oilSh = 0.29; gasSh = 0.21; coalSh = 0.09;
      oilIdr = 0.94; gasIdr = 0.88; coalIdr = 0.52; baseRisk = 0.34;
      break;
    case 'fossil_exporter':
      oilSh = 0.42; gasSh = 0.44; coalSh = 0.04;
      oilIdr = 0.06; gasIdr = 0.08; coalIdr = 0.15; baseRisk = 0.20;
      break;
    case 'diversified_oecd':
      oilSh = 0.35; gasSh = 0.26; coalSh = 0.10;
      oilIdr = 0.90; gasIdr = 0.82; coalIdr = 0.68; baseRisk = 0.34;
      break;
    case 'coal_industrial':
      oilSh = 0.27; gasSh = 0.21; coalSh = 0.36;
      oilIdr = 0.72; gasIdr = 0.45; coalIdr = 0.38; baseRisk = 0.42;
      break;
    case 'solar_mena':
      oilSh = 0.44; gasSh = 0.42; coalSh = 0.03;
      oilIdr = 0.78; gasIdr = 0.68; coalIdr = 0.80; baseRisk = 0.56;
      break;
    case 'latam_mixed':
      oilSh = 0.40; gasSh = 0.24; coalSh = 0.06;
      oilIdr = 0.56; gasIdr = 0.42; coalIdr = 0.50; baseRisk = 0.28;
      break;
    case 'mineral_producer':
      oilSh = 0.30; gasSh = 0.14; coalSh = 0.20;
      oilIdr = 0.74; gasIdr = 0.48; coalIdr = 0.30; baseRisk = 0.38;
      break;
    case 'emerging_africa':
      oilSh = 0.28; gasSh = 0.10; coalSh = 0.06;
      oilIdr = 0.88; gasIdr = 0.55; coalIdr = 0.60; baseRisk = 0.50;
      break;
    case 'island_diesel':
      oilSh = 0.74; gasSh = 0.08; coalSh = 0.02;
      oilIdr = 0.98; gasIdr = 0.96; coalIdr = 0.95; baseRisk = 0.52;
      break;
    case 'microstate_grid':
      oilSh = 0.44; gasSh = 0.30; coalSh = 0.02;
      oilIdr = 0.99; gasIdr = 0.99; coalIdr = 0.99; baseRisk = 0.28;
      break;
    case 'polar_remote':
      oilSh = 0.76; gasSh = 0.04; coalSh = 0.02;
      oilIdr = 0.99; gasIdr = 0.99; coalIdr = 0.99; baseRisk = 0.58;
      break;
  }

  oilSh = clamp(oilSh + j1, 0.06, 0.80);
  gasSh = clamp(gasSh + j2, 0.02, 0.50);
  coalSh = clamp(coalSh - j1 * 0.5, 0.01, 0.45);
  const totalFossil = oilSh + gasSh + coalSh;
  if (totalFossil > 0.95) {
    const scale = 0.95 / totalFossil;
    oilSh *= scale;
    gasSh *= scale;
    coalSh *= scale;
  }

  const oilChokepoint =
    region === 'Asia-Pacific'
      ? 'Hormuz / Malacca'
      : region === 'Europe'
        ? 'Suez / North Sea'
        : region === 'Americas'
          ? 'Gulf / Panama'
          : 'Hormuz / Red Sea';

  const oilPartners: BilateralPartner[] = [
    { partnerIso: 'SAU', partnerName: 'Saudi Arabia', share: 0.38, chokepointRisk: clamp(baseRisk + 0.18, 0.12, 0.78), chokepointName: oilChokepoint },
    { partnerIso: 'USA', partnerName: 'United States', share: 0.34, chokepointRisk: clamp(baseRisk - 0.12, 0.10, 0.48), chokepointName: 'Atlantic / Gulf' },
    { partnerIso: 'NOR', partnerName: 'Norway / Regional', share: 0.28, chokepointRisk: clamp(baseRisk - 0.16, 0.08, 0.42), chokepointName: 'Regional Sea Lane' },
  ];

  const gasPartners: BilateralPartner[] = [
    { partnerIso: 'QAT', partnerName: 'Qatar LNG', share: 0.40, chokepointRisk: clamp(baseRisk + 0.22, 0.16, 0.80), chokepointName: 'Strait of Hormuz' },
    { partnerIso: 'USA', partnerName: 'US LNG', share: 0.35, chokepointRisk: clamp(baseRisk - 0.10, 0.12, 0.45), chokepointName: 'Trans-Oceanic LNG' },
    { partnerIso: 'DZA', partnerName: 'Regional Pipeline', share: 0.25, chokepointRisk: clamp(baseRisk - 0.06, 0.10, 0.46), chokepointName: 'Regional Pipeline' },
  ];

  const coalPartners: BilateralPartner[] = [
    { partnerIso: 'AUS', partnerName: 'Australia', share: 0.46, chokepointRisk: clamp(baseRisk, 0.16, 0.54), chokepointName: 'Indo-Pacific Bulk' },
    { partnerIso: 'IDN', partnerName: 'Indonesia', share: 0.34, chokepointRisk: clamp(baseRisk + 0.06, 0.18, 0.58), chokepointName: 'Malacca / Sunda' },
    { partnerIso: 'COL', partnerName: 'Colombia / ZAF', share: 0.20, chokepointRisk: clamp(baseRisk - 0.04, 0.14, 0.44), chokepointName: 'Atlantic Bulk' },
  ];

  return [
    { carrier: 'oil', tpesShare: Number(oilSh.toFixed(3)), idr: Number(clamp(oilIdr + j1 * 0.4, 0.02, 0.99).toFixed(2)), partners: oilPartners },
    { carrier: 'gas', tpesShare: Number(gasSh.toFixed(3)), idr: Number(clamp(gasIdr + j2 * 0.4, 0.02, 0.99).toFixed(2)), partners: gasPartners },
    { carrier: 'coal', tpesShare: Number(coalSh.toFixed(3)), idr: Number(clamp(coalIdr - j1 * 0.3, 0.02, 0.99).toFixed(2)), partners: coalPartners },
  ];
}

function buildMineralSupply(
  arch: EnergyArchetype,
  region: RegionVal,
  iso3: string
): MineralSupplyInput[] {
  const partners = regionMineralPartners(region, iso3);
  const isProducer = arch === 'mineral_producer';
  const j = (isoHash(iso3, 31) - 0.5) * 0.08;
  const baseIdr = isProducer ? 0.46 : arch === 'diversified_oecd' ? 0.92 : 0.96;

  return [
    { mineral: 'polysilicon', pipelineShare: 0.28, idr: Number(clamp(baseIdr + 0.04 + j, 0.35, 0.99).toFixed(2)), partners },
    { mineral: 'lithium', pipelineShare: 0.24, idr: Number(clamp(baseIdr + j, 0.25, 0.99).toFixed(2)), partners },
    { mineral: 'copper', pipelineShare: 0.24, idr: Number(clamp((isProducer ? 0.22 : baseIdr - 0.04) + j, 0.12, 0.98).toFixed(2)), partners },
    { mineral: 'rare_earths', pipelineShare: 0.24, idr: Number(clamp(baseIdr + 0.05 - j, 0.40, 0.99).toFixed(2)), partners },
  ];
}

export function buildSynthesizedTerritoryProfiles(): CountryEnergyProfile[] {
  return WORLD_TERRITORY_SEEDS.map((seed) => {
    const [iso3, name, regionGroup, incomeGroup, arch, populationM, gdpPerCapitaPpp, latitudeDeg, tpesEj] = seed;

    const absLat = Math.abs(latitudeDeg);
    const jA = (isoHash(iso3, 41) - 0.5) * 0.18;
    const jB = (isoHash(iso3, 42) - 0.5) * 0.16;
    const jC = (isoHash(iso3, 43) - 0.5) * 0.14;

    // Peak load roughly scales with TPES & electricity share (GW)
    const peakLoadGw = Math.max(0.004, Number((tpesEj * 6.8 * (1 + jA * 0.35)).toFixed(3)));
    const hourlyBaseLoadGw = Number((peakLoadGw * 0.68).toFixed(3));

    // Grid flexibility, SAIDI, and Dunkelflaute by archetype & latitude
    let adequacyMult = 1.05;
    let saidiHours = 2.4;
    let elecAccess = 0.99;
    let cleanCooking = 0.96;
    let affordableShare = 0.88;
    let retailPrice = 145;
    let mefCo2 = 420;
    let co2Cap = 5.4;
    let pm25Cap = 2.6;
    let informalBiomassShare = 0.04;
    let measVar = 0.032;

    switch (arch) {
      case 'hydro_nordic':
        adequacyMult = 1.34; saidiHours = 0.65; elecAccess = 1.0; cleanCooking = 0.99; affordableShare = 0.94;
        retailPrice = 155; mefCo2 = 110; co2Cap = 3.8; pm25Cap = 1.3; informalBiomassShare = 0.03; measVar = 0.018;
        break;
      case 'nuclear_mixed':
        adequacyMult = 1.24; saidiHours = 0.85; elecAccess = 1.0; cleanCooking = 0.99; affordableShare = 0.91;
        retailPrice = 195; mefCo2 = 215; co2Cap = 5.6; pm25Cap = 1.8; informalBiomassShare = 0.02; measVar = 0.020;
        break;
      case 'fossil_exporter':
        adequacyMult = 1.18; saidiHours = 4.2; elecAccess = 0.98; cleanCooking = 0.96; affordableShare = 0.90;
        retailPrice = 68; mefCo2 = 540; co2Cap = 15.8; pm25Cap = 4.4; informalBiomassShare = 0.03; measVar = 0.055;
        break;
      case 'diversified_oecd':
        adequacyMult = 1.20; saidiHours = 0.72; elecAccess = 1.0; cleanCooking = 1.0; affordableShare = 0.92;
        retailPrice = 225; mefCo2 = 345; co2Cap = 6.9; pm25Cap = 1.9; informalBiomassShare = 0.02; measVar = 0.017;
        break;
      case 'coal_industrial':
        adequacyMult = 1.06; saidiHours = 7.4; elecAccess = 0.97; cleanCooking = 0.76; affordableShare = 0.82;
        retailPrice = 102; mefCo2 = 760; co2Cap = 5.9; pm25Cap = 5.2; informalBiomassShare = 0.14; measVar = 0.048;
        break;
      case 'solar_mena':
        adequacyMult = 1.02; saidiHours = 8.8; elecAccess = 0.95; cleanCooking = 0.90; affordableShare = 0.80;
        retailPrice = 84; mefCo2 = 520; co2Cap = 3.6; pm25Cap = 3.9; informalBiomassShare = 0.06; measVar = 0.062;
        break;
      case 'latam_mixed':
        adequacyMult = 1.12; saidiHours = 6.5; elecAccess = 0.98; cleanCooking = 0.87; affordableShare = 0.83;
        retailPrice = 138; mefCo2 = 365; co2Cap = 3.1; pm25Cap = 2.4; informalBiomassShare = 0.10; measVar = 0.038;
        break;
      case 'mineral_producer':
        adequacyMult = 0.96; saidiHours = 14.5; elecAccess = 0.72; cleanCooking = 0.44; affordableShare = 0.74;
        retailPrice = 114; mefCo2 = 480; co2Cap = 2.6; pm25Cap = 3.6; informalBiomassShare = 0.34; measVar = 0.075;
        break;
      case 'emerging_africa':
        adequacyMult = 0.76; saidiHours = 36.0; elecAccess = 0.54; cleanCooking = 0.24; affordableShare = 0.64;
        retailPrice = 126; mefCo2 = 470; co2Cap = 0.85; pm25Cap = 4.8; informalBiomassShare = 0.58; measVar = 0.105;
        break;
      case 'island_diesel':
        adequacyMult = 0.94; saidiHours = 7.8; elecAccess = 0.97; cleanCooking = 0.89; affordableShare = 0.78;
        retailPrice = 278; mefCo2 = 640; co2Cap = 4.6; pm25Cap = 2.5; informalBiomassShare = 0.05; measVar = 0.058;
        break;
      case 'microstate_grid':
        adequacyMult = 1.32; saidiHours = 0.32; elecAccess = 1.0; cleanCooking = 1.0; affordableShare = 0.95;
        retailPrice = 232; mefCo2 = 310; co2Cap = 6.4; pm25Cap = 1.6; informalBiomassShare = 0.01; measVar = 0.022;
        break;
      case 'polar_remote':
        adequacyMult = 0.88; saidiHours = 6.2; elecAccess = 1.0; cleanCooking = 1.0; affordableShare = 0.90;
        retailPrice = 340; mefCo2 = 660; co2Cap = 7.5; pm25Cap = 1.4; informalBiomassShare = 0.01; measVar = 0.085;
        break;
    }

    // Income-tier refinements so High-income mineral/island/hydro states reflect empirical access & reliability
    if (incomeGroup === 'High') {
      elecAccess = Math.max(elecAccess, 0.995);
      cleanCooking = Math.max(cleanCooking, 0.985);
      affordableShare = Math.max(affordableShare, 0.88);
      saidiHours = Math.min(saidiHours, arch === 'island_diesel' ? 3.8 : 1.8);
      informalBiomassShare = Math.min(informalBiomassShare, 0.03);
      measVar = Math.min(measVar, 0.035);
      if (arch === 'mineral_producer') {
        co2Cap = 13.8;
        mefCo2 = 590;
        adequacyMult = 1.24;
      }
    } else if (incomeGroup === 'Lower-Middle' && arch === 'hydro_nordic') {
      elecAccess = 0.91;
      cleanCooking = 0.56;
      saidiHours = 11.2;
      informalBiomassShare = 0.36;
      co2Cap = 0.95;
      measVar = 0.068;
    }

    // Apply micro-variation
    saidiHours = Number(Math.max(0.15, saidiHours * (1 + jA * 0.45)).toFixed(2));
    elecAccess = Number(clamp(elecAccess + jB * 0.06, 0.22, 1.0).toFixed(3));
    cleanCooking = Number(clamp(cleanCooking + jC * 0.08, 0.08, 1.0).toFixed(3));
    affordableShare = Number(clamp(affordableShare + jA * 0.06, 0.48, 0.98).toFixed(3));
    retailPrice = Math.round(clamp(retailPrice * (1 + jB * 0.25), 35, 420));
    mefCo2 = Math.round(clamp(mefCo2 * (1 + jC * 0.2), 35, 920));
    co2Cap = Number(Math.max(0.25, co2Cap * (1 + jA * 0.35)).toFixed(2));
    pm25Cap = Number(Math.max(0.6, pm25Cap * (1 + jB * 0.3)).toFixed(2));

    const dunkelflauteShare = Number(
      clamp(0.014 + (absLat / 90) * 0.082 + jC * 0.018, 0.008, 0.135).toFixed(3)
    );

    const dispCapacityGw = Number((peakLoadGw * adequacyMult * 0.78).toFixed(3));
    const storageCapacityGw = Number((peakLoadGw * adequacyMult * 0.09).toFixed(3));
    const interconnectorGw = Number(
      (
        peakLoadGw *
        adequacyMult *
        (arch === 'island_diesel' || arch === 'polar_remote' ? 0.01 : 0.16)
      ).toFixed(3)
    );

    const windInstalledGw = Number((peakLoadGw * (0.12 + (absLat / 90) * 0.38)).toFixed(3));
    const solarInstalledGw = Number((peakLoadGw * (0.42 - (absLat / 90) * 0.24)).toFixed(3));
    const nuclearHydroBaseloadGw = Number(
      (
        peakLoadGw *
        (arch === 'hydro_nordic' ? 0.64 : arch === 'nuclear_mixed' ? 0.56 : 0.16)
      ).toFixed(3)
    );

    const meanWindSpeedMs = Number(clamp(4.4 + (absLat / 90) * 4.2 + jA * 1.4, 3.6, 10.4).toFixed(1));
    const peakSolarIrradianceWm2 = Math.round(clamp(1040 - absLat * 7.2 + jB * 90, 320, 1080));

    // Multi-source Bayesian energy balance discrepancies
    const informalFactor = 1 + informalBiomassShare * 0.42;
    const ieaTpesEj = Number(tpesEj.toFixed(4));
    const unEnergyTpesEj = Number((tpesEj * (1 + jA * 0.08)).toFixed(4));
    const emberImpliedEj = Number((tpesEj * (1 + jB * 0.10)).toFixed(4));
    const viirsSatelliteEj = Number((tpesEj * informalFactor * (1 + jC * 0.08)).toFixed(4));
    const sentinelFlaringAdjEj = Number(
      (tpesEj * (arch === 'fossil_exporter' ? 1.07 : 1.01 + jA * 0.06)).toFixed(4)
    );

    return {
      iso3,
      name,
      regionGroup,
      incomeGroup,
      year: 2025,
      populationM,
      gdpPerCapitaPpp,
      tpesEj: ieaTpesEj,
      fossilSupply: buildFossilSupply(arch, regionGroup, iso3),
      mineralSupply: buildMineralSupply(arch, regionGroup, iso3),
      dispCapacityGw,
      storageCapacityGw,
      interconnectorGw,
      peakLoadGw,
      saidiHours,
      dunkelflauteShare,
      stressors: {
        co2ePerCapita: co2Cap,
        pm25PerCapita: pm25Cap,
        soxNoxPerCapita: Number((pm25Cap * 5.6).toFixed(1)),
        coolingWaterPerCapita: Math.round(clamp(115 + (gdpPerCapitaPpp / 50000) * 140 + jC * 45, 45, 420)),
        landUsePerCapita: Math.round(clamp(240 + (1 - absLat / 90) * 180 + jA * 90, 120, 640)),
      },
      electricityAccess: elecAccess,
      cleanCookingAccess: cleanCooking,
      affordableHouseholdsShare: affordableShare,
      retailPriceUsdMwh: retailPrice,
      avgMefCo2KgMwh: mefCo2,
      avgMefPm25KgMwh: Number((mefCo2 / 640).toFixed(2)),
      avgMefWaterM3Mwh: Number(clamp(1.2 + (mefCo2 / 900) * 1.9, 0.4, 3.6).toFixed(2)),
      hourlyBaseLoadGw,
      windInstalledGw,
      solarInstalledGw,
      nuclearHydroBaseloadGw,
      coalMarginShare: arch === 'coal_industrial' ? 0.72 : arch === 'hydro_nordic' ? 0.05 : 0.24,
      latitudeDeg,
      meanWindSpeedMs,
      peakSolarIrradianceWm2,
      balanceSources: {
        ieaTpesEj,
        unEnergyTpesEj,
        emberImpliedEj,
        viirsSatelliteEj,
        sentinelFlaringAdjEj,
        informalBiomassShare: Number(informalBiomassShare.toFixed(3)),
        measurementVariance: Number(measVar.toFixed(3)),
      },
    };
  });
}
