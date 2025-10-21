/**
 * Coordinate conversion utilities for converting between geographic coordinates
 * and 3D world coordinates in the mapping system.
 */

export interface GeographicCoordinate {
	latitude: number;
	longitude: number;
}

export interface WorldCoordinate {
	x: number;
	y: number;
	z: number;
}

export interface MapBounds {
	north: number;
	south: number;
	east: number;
	west: number;
}

/**
 * Utility class for coordinate system conversions
 */
export class CoordinateUtils {
	// World dimensions for the map plane
	private static readonly WORLD_WIDTH = 200;
	private static readonly WORLD_HEIGHT = 100;

	// Geographic bounds of the world map
	private static readonly MAP_BOUNDS: MapBounds = {
		north: 85.0511, // Web Mercator projection limits
		south: -85.0511,
		east: 180,
		west: -180,
	};

	/**
	 * Convert latitude/longitude to world coordinates
	 * Uses Web Mercator projection for more accurate mapping
	 */
	static geographicToWorld(coord: GeographicCoordinate): WorldCoordinate {
		// Normalize longitude to [-180, 180]
		let longitude = ((coord.longitude % 360) + 360) % 360;
		if (longitude > 180) longitude -= 360;

		// Clamp latitude to valid Web Mercator bounds
		const latitude = Math.max(
			this.MAP_BOUNDS.south,
			Math.min(this.MAP_BOUNDS.north, coord.latitude)
		);

		// Convert to normalized coordinates [0, 1]
		const normalizedX =
			(longitude - this.MAP_BOUNDS.west) /
			(this.MAP_BOUNDS.east - this.MAP_BOUNDS.west);

		// Use Web Mercator projection for Y coordinate
		const latRad = (latitude * Math.PI) / 180;
		const mercatorY = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
		const northMercator = Math.log(
			Math.tan(Math.PI / 4 + (this.MAP_BOUNDS.north * Math.PI) / 360)
		);
		const southMercator = Math.log(
			Math.tan(Math.PI / 4 + (this.MAP_BOUNDS.south * Math.PI) / 360)
		);

		const normalizedY =
			(mercatorY - southMercator) / (northMercator - southMercator);

		// Convert to world coordinates
		// Center the map at origin, so coordinates range from -width/2 to width/2
		const worldX = (normalizedX - 0.5) * this.WORLD_WIDTH;
		const worldZ = (0.5 - normalizedY) * this.WORLD_HEIGHT; // Flip Z for correct orientation

		return {
			x: worldX,
			y: 0, // Maps are typically flat, so Y is always 0
			z: worldZ,
		};
	}

	/**
	 * Convert world coordinates back to latitude/longitude
	 */
	static worldToGeographic(coord: WorldCoordinate): GeographicCoordinate {
		// Convert world coordinates to normalized coordinates
		const normalizedX = coord.x / this.WORLD_WIDTH + 0.5;
		const normalizedY = 0.5 - coord.z / this.WORLD_HEIGHT;

		// Convert normalized X to longitude
		const longitude =
			this.MAP_BOUNDS.west +
			normalizedX * (this.MAP_BOUNDS.east - this.MAP_BOUNDS.west);

		// Convert normalized Y back from Web Mercator projection
		const northMercator = Math.log(
			Math.tan(Math.PI / 4 + (this.MAP_BOUNDS.north * Math.PI) / 360)
		);
		const southMercator = Math.log(
			Math.tan(Math.PI / 4 + (this.MAP_BOUNDS.south * Math.PI) / 360)
		);

		const mercatorY =
			southMercator + normalizedY * (northMercator - southMercator);
		const latitude =
			((2 * Math.atan(Math.exp(mercatorY)) - Math.PI / 2) * 180) /
			Math.PI;

		return {
			latitude: Math.max(
				this.MAP_BOUNDS.south,
				Math.min(this.MAP_BOUNDS.north, latitude)
			),
			longitude:
				((longitude % 360) + 360) % 360 > 180
					? longitude - 360
					: longitude,
		};
	}

	/**
	 * Calculate distance between two geographic coordinates in kilometers
	 * Using the Haversine formula
	 */
	static calculateDistance(
		coord1: GeographicCoordinate,
		coord2: GeographicCoordinate
	): number {
		const R = 6371; // Earth's radius in kilometers

		const lat1Rad = (coord1.latitude * Math.PI) / 180;
		const lat2Rad = (coord2.latitude * Math.PI) / 180;
		const deltaLatRad =
			((coord2.latitude - coord1.latitude) * Math.PI) / 180;
		const deltaLonRad =
			((coord2.longitude - coord1.longitude) * Math.PI) / 180;

		const a =
			Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
			Math.cos(lat1Rad) *
				Math.cos(lat2Rad) *
				Math.sin(deltaLonRad / 2) *
				Math.sin(deltaLonRad / 2);

		const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

		return R * c;
	}

	/**
	 * Get the bounds of the current view in geographic coordinates
	 */
	static getViewBounds(worldBounds: {
		minX: number;
		maxX: number;
		minZ: number;
		maxZ: number;
	}): MapBounds {
		const topLeft = this.worldToGeographic({
			x: worldBounds.minX,
			y: 0,
			z: worldBounds.minZ,
		});
		const bottomRight = this.worldToGeographic({
			x: worldBounds.maxX,
			y: 0,
			z: worldBounds.maxZ,
		});

		return {
			north: topLeft.latitude,
			south: bottomRight.latitude,
			east: bottomRight.longitude,
			west: topLeft.longitude,
		};
	}

	/**
	 * Get world dimensions for reference
	 */
	static getWorldDimensions() {
		return {
			width: this.WORLD_WIDTH,
			height: this.WORLD_HEIGHT,
		};
	}

	/**
	 * Get map bounds for reference
	 */
	static getMapBounds(): MapBounds {
		return { ...this.MAP_BOUNDS };
	}
}
