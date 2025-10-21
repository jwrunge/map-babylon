import {
	Scene,
	MeshBuilder,
	StandardMaterial,
	Texture,
	Vector3,
	Color3,
} from "@babylonjs/core";
import { CoordinateUtils, type GeographicCoordinate } from "./coordinateUtils";

/**
 * Interface for map rendering configuration
 */
export interface MapConfig {
	textureUrl?: string;
	showGrid?: boolean;
	backgroundColor?: Color3;
}

/**
 * Class responsible for rendering the map geometry and textures
 */
export class MapRenderer {
	private scene: Scene;
	private mapMesh: any; // Babylon.js Mesh type
	private material!: StandardMaterial;
	private config: MapConfig;

	constructor(scene: Scene, config: MapConfig = {}) {
		this.scene = scene;
		this.config = {
			showGrid: false,
			backgroundColor: new Color3(0.2, 0.4, 0.6),
			...config,
		};

		this.createMapGeometry();
		this.setupMaterial();
	}

	/**
	 * Create the basic map geometry - a plane representing the world
	 */
	private createMapGeometry(): void {
		const worldDimensions = CoordinateUtils.getWorldDimensions();

		// Create a large plane to represent the map
		this.mapMesh = MeshBuilder.CreatePlane(
			"mapPlane",
			{
				width: worldDimensions.width,
				height: worldDimensions.height,
				sideOrientation: 2, // Double-sided
			},
			this.scene
		);

		// Rotate the plane to lie flat (horizontal)
		this.mapMesh.rotation.x = Math.PI / 2;
		this.mapMesh.position.y = 0;

		// Add subdivision for better detail if needed
		this.mapMesh.subdivisions = 32;
	}

	/**
	 * Setup the material and texture for the map
	 */
	private setupMaterial(): void {
		this.material = new StandardMaterial("mapMaterial", this.scene);

		if (this.config.textureUrl) {
			// Load external texture (e.g., from a map tile service)
			const texture = new Texture(this.config.textureUrl, this.scene);
			texture.wrapU = Texture.CLAMP_ADDRESSMODE;
			texture.wrapV = Texture.CLAMP_ADDRESSMODE;
			this.material.diffuseTexture = texture;
		} else {
			// Create a simple procedural texture as fallback
			this.createProceduralTexture();
		}

		// Set material properties
		this.material.specularColor = new Color3(0, 0, 0); // No shine
		this.material.ambientColor =
			this.config.backgroundColor || new Color3(0.2, 0.4, 0.6);

		// Apply material to the mesh
		this.mapMesh.material = this.material;
	}

	/**
	 * Create a simple procedural texture when no external texture is provided
	 */
	private createProceduralTexture(): void {
		// Create a simple gradient texture to represent water/land
		const canvas = document.createElement("canvas");
		canvas.width = 512;
		canvas.height = 256;
		const ctx = canvas.getContext("2d");

		if (ctx) {
			// Create a gradient from blue (water) to green/brown (land)
			const gradient = ctx.createLinearGradient(0, 0, 0, 256);
			gradient.addColorStop(0, "#4A90E2"); // Ocean blue
			gradient.addColorStop(0.3, "#87CEEB"); // Sky blue
			gradient.addColorStop(0.5, "#90EE90"); // Light green
			gradient.addColorStop(0.7, "#8FBC8F"); // Dark sea green
			gradient.addColorStop(1, "#DEB887"); // Burlywood

			ctx.fillStyle = gradient;
			ctx.fillRect(0, 0, 512, 256);

			// Add some simple land masses (very basic)
			ctx.fillStyle = "#228B22"; // Forest green
			this.drawSimpleLandmasses(ctx);

			if (this.config.showGrid) {
				this.drawGrid(ctx);
			}
		}

		// Convert canvas to Babylon.js texture
		const texture = new Texture(
			`data:image/png;base64,${canvas.toDataURL().split(",")[1]}`,
			this.scene
		);
		texture.wrapU = Texture.CLAMP_ADDRESSMODE;
		texture.wrapV = Texture.CLAMP_ADDRESSMODE;
		this.material.diffuseTexture = texture;
	}

	/**
	 * Draw simple landmasses on the texture
	 */
	private drawSimpleLandmasses(ctx: CanvasRenderingContext2D): void {
		// Very simplified continents
		ctx.beginPath();

		// North America (approximate)
		ctx.ellipse(130, 80, 40, 35, 0, 0, 2 * Math.PI);

		// South America (approximate)
		ctx.ellipse(150, 160, 20, 45, 0, 0, 2 * Math.PI);

		// Europe/Africa (approximate)
		ctx.ellipse(280, 100, 25, 50, 0, 0, 2 * Math.PI);

		// Asia (approximate)
		ctx.ellipse(380, 90, 60, 40, 0, 0, 2 * Math.PI);

		// Australia (approximate)
		ctx.ellipse(420, 180, 25, 15, 0, 0, 2 * Math.PI);

		ctx.fill();
	}

	/**
	 * Draw coordinate grid on the texture
	 */
	private drawGrid(ctx: CanvasRenderingContext2D): void {
		ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
		ctx.lineWidth = 1;

		// Draw longitude lines (vertical)
		for (let i = 0; i <= 512; i += 512 / 12) {
			ctx.beginPath();
			ctx.moveTo(i, 0);
			ctx.lineTo(i, 256);
			ctx.stroke();
		}

		// Draw latitude lines (horizontal)
		for (let i = 0; i <= 256; i += 256 / 6) {
			ctx.beginPath();
			ctx.moveTo(0, i);
			ctx.lineTo(512, i);
			ctx.stroke();
		}
	}

	/**
	 * Update the map texture with a new URL
	 */
	updateTexture(textureUrl: string): void {
		if (this.material.diffuseTexture) {
			this.material.diffuseTexture.dispose();
		}

		const texture = new Texture(textureUrl, this.scene);
		texture.wrapU = Texture.CLAMP_ADDRESSMODE;
		texture.wrapV = Texture.CLAMP_ADDRESSMODE;
		this.material.diffuseTexture = texture;
	}

	/**
	 * Add a marker at a specific geographic coordinate
	 */
	addMarker(
		coordinate: GeographicCoordinate,
		options: { color?: Color3; height?: number } = {}
	): any {
		const worldPos = CoordinateUtils.geographicToWorld(coordinate);

		const marker = MeshBuilder.CreateCylinder(
			"marker",
			{
				height: options.height || 2,
				diameterTop: 0.5,
				diameterBottom: 1,
				tessellation: 8,
			},
			this.scene
		);

		marker.position = new Vector3(
			worldPos.x,
			(options.height || 2) / 2,
			worldPos.z
		);

		const markerMaterial = new StandardMaterial(
			"markerMaterial",
			this.scene
		);
		markerMaterial.diffuseColor = options.color || new Color3(1, 0, 0); // Red by default
		marker.material = markerMaterial;

		return marker;
	}

	/**
	 * Get the map mesh for direct manipulation if needed
	 */
	getMapMesh(): any {
		return this.mapMesh;
	}

	/**
	 * Get the material for direct manipulation if needed
	 */
	getMaterial(): StandardMaterial {
		return this.material;
	}

	/**
	 * Enable or disable grid display
	 */
	setGridVisible(visible: boolean): void {
		this.config.showGrid = visible;
		this.setupMaterial(); // Recreate the texture with/without grid
	}

	/**
	 * Clean up resources
	 */
	dispose(): void {
		if (this.material) {
			this.material.dispose();
		}
		if (this.mapMesh) {
			this.mapMesh.dispose();
		}
	}
}
