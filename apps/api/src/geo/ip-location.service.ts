import { resolve } from "node:path";

import { Injectable, Logger } from "@nestjs/common";
import { latitudeSchema, longitudeSchema, type GeoPlaceDto } from "@42markets/contracts";
import { open, validate, type CityResponse, type Reader } from "maxmind";

import { CommunesService } from "./communes.service.js";

/** Default location of the database `scripts/update-geoip.sh` downloads (relative to apps/api, where the API runs in dev). */
const DEFAULT_DB_PATH = resolve(process.cwd(), "../../data/geoip/dbip-city-lite.mmdb");

/**
 * A first-visit guess of the visitor's town from their IP — so the header
 * opens on their area rather than on Saint-Étienne — read from a LOCAL copy
 * of DB-IP's free "IP to City Lite" database (CC BY 4.0, refreshed monthly by
 * `scripts/update-geoip.sh`): the IP never leaves this server. The town's
 * name and postal codes then come from geo.api.gouv.fr, which only receives
 * coordinates. City-level at best and often wrong on mobile networks: the
 * browser's own position, or the visitor's pick, always takes over.
 * Null whenever unsure (no database, private IP, outside France…).
 */
@Injectable()
export class IpLocationService {
  private readonly logger = new Logger(IpLocationService.name);
  private readonly dbPath = process.env.GEOIP_DB_PATH?.trim() || DEFAULT_DB_PATH;
  private reader: Promise<Reader<CityResponse> | null> | null = null;

  constructor(private readonly communes: CommunesService) {}

  async locate(ip: string | undefined): Promise<GeoPlaceDto | null> {
    const address = ip?.replace(/^::ffff:/, "");
    if (!address || !validate(address)) return null;
    const reader = await this.openReader();
    const record = reader?.get(address);
    if (!record || record.country?.iso_code !== "FR") return null;
    const latitude = record.location?.latitude;
    const longitude = record.location?.longitude;
    // Metropolitan France + Corsica only, like every other place in the app.
    if (!latitudeSchema.safeParse(latitude).success || !longitudeSchema.safeParse(longitude).success) return null;

    const commune = await this.communes.findAt({ latitude: latitude as number, longitude: longitude as number });
    if (!commune) return null;
    const postalCode = commune.postalCodes[0];
    return {
      label: `${commune.name} (${postalCode})`,
      city: commune.name,
      postalCode,
      latitude: commune.center?.latitude ?? (latitude as number),
      longitude: commune.center?.longitude ?? (longitude as number),
    };
  }

  /** Opened once, then reloaded by maxmind itself whenever the monthly update replaces the file. */
  private openReader(): Promise<Reader<CityResponse> | null> {
    this.reader ??= open<CityResponse>(this.dbPath, { watchForUpdates: true, watchForUpdatesNonPersistent: true }).catch((error: unknown) => {
      this.logger.warn(`No IP geolocation database at ${this.dbPath} (${(error as Error).message}): first visits start on the default place.`);
      return null;
    });
    return this.reader;
  }
}
