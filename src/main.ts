import {
	Engine,
	Scene,
	HemisphericLight,
	Vector3,
	Color3,
	Color4,
} from "@babylonjs/core";
import { CoordinateUtils, type GeographicCoordinate } from "./coordinateUtils";
import { MapRenderer, type MapConfig } from "./mapRenderer";
import {
	CameraController,
	type CameraAnimationOptions,
} from "./cameraController";

/**
 * Main mapping system class that ties everything together
 */
export class BabylonMappingSystem {
	private engine!: Engine;
	private scene!: Scene;
	private mapRenderer!: MapRenderer;
	private cameraController!: CameraController;
	private canvas: HTMLCanvasElement;

	constructor(canvasId: string, config: MapConfig = {}) {
		this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
		if (!this.canvas) {
			throw new Error(`Canvas element with id '${canvasId}' not found`);
		}

		this.initializeBabylon();
		this.createScene();
		this.setupLighting();

		// Initialize components
		this.mapRenderer = new MapRenderer(this.scene, config);
		this.cameraController = new CameraController(this.scene, this.canvas);

		this.startRenderLoop();
		this.setupEventListeners();
	}

	/**
	 * Initialize Babylon.js engine
	 */
	private initializeBabylon(): void {
		this.engine = new Engine(this.canvas, true, {
			preserveDrawingBuffer: true,
			stencil: true,
			antialias: true,
		});

		// Handle browser resize
		window.addEventListener("resize", () => {
			this.engine.resize();
		});
	}

	/**
	 * Create the 3D scene
	 */
	private createScene(): void {
		this.scene = new Scene(this.engine);
		this.scene.clearColor = new Color4(0.2, 0.4, 0.6, 1); // Ocean blue background
	}

	/**
	 * Setup lighting for the scene
	 */
	private setupLighting(): void {
		// Create ambient lighting
		const light = new HemisphericLight(
			"mapLight",
			new Vector3(0, 1, 0),
			this.scene
		);
		light.intensity = 0.8;
		light.diffuse = new Color3(1, 1, 1);
		light.specular = new Color3(0, 0, 0); // No specular highlights
	}

	/**
	 * Start the render loop
	 */
	private startRenderLoop(): void {
		this.engine.runRenderLoop(() => {
			this.scene.render();
		});
	}

	/**
	 * Setup event listeners for UI controls
	 */
	private setupEventListeners(): void {
		// Zoom to location button
		const zoomButton = document.getElementById("zoomToLocation");
		if (zoomButton) {
			zoomButton.addEventListener("click", () => {
				const latInput = document.getElementById(
					"latitude"
				) as HTMLInputElement;
				const lonInput = document.getElementById(
					"longitude"
				) as HTMLInputElement;

				if (latInput && lonInput) {
					const lat = parseFloat(latInput.value);
					const lon = parseFloat(lonInput.value);

					if (!isNaN(lat) && !isNaN(lon)) {
						this.zoomToLocation({ latitude: lat, longitude: lon });
					}
				}
			});
		}

		// Reset view button
		const resetButton = document.getElementById("resetView");
		if (resetButton) {
			resetButton.addEventListener("click", () => {
				this.resetView();
			});
		}

		// Update coordinates display periodically
		setInterval(() => {
			this.updateCoordinatesDisplay();
		}, 500);
	}

	/**
	 * Update the coordinates display in the UI
	 */
	private updateCoordinatesDisplay(): void {
		const currentCenter = this.cameraController.getCurrentCenter();
		const currentZoom = this.cameraController.getCurrentZoom();

		const coordsElement = document.getElementById("currentCoords");
		const zoomElement = document.getElementById("zoomLevel");

		if (coordsElement) {
			const latDir = currentCenter.latitude >= 0 ? "N" : "S";
			const lonDir = currentCenter.longitude >= 0 ? "E" : "W";
			coordsElement.textContent = `Current: ${Math.abs(
				currentCenter.latitude
			).toFixed(4)}°${latDir}, ${Math.abs(
				currentCenter.longitude
			).toFixed(4)}°${lonDir}`;
		}

		if (zoomElement) {
			zoomElement.textContent = `Zoom: ${currentZoom.toFixed(2)}x`;
		}
	}

	/**
	 * Zoom to a specific geographic location
	 */
	async zoomToLocation(
		coordinate: GeographicCoordinate,
		zoomLevel?: number,
		options?: CameraAnimationOptions
	): Promise<void> {
		return this.cameraController.zoomToLocation(
			coordinate,
			zoomLevel,
			options
		);
	}

	/**
	 * Reset the view to the default position
	 */
	async resetView(options?: CameraAnimationOptions): Promise<void> {
		return this.cameraController.resetView(options);
	}

	/**
	 * Add a marker at a specific location
	 */
	addMarker(
		coordinate: GeographicCoordinate,
		options?: { color?: Color3; height?: number }
	): any {
		return this.mapRenderer.addMarker(coordinate, options);
	}

	/**
	 * Fit the view to show specific bounds
	 */
	async fitToBounds(
		bounds: { north: number; south: number; east: number; west: number },
		padding?: number,
		options?: CameraAnimationOptions
	): Promise<void> {
		return this.cameraController.fitToBounds(bounds, padding, options);
	}

	/**
	 * Get current camera position in geographic coordinates
	 */
	getCurrentCenter(): GeographicCoordinate {
		return this.cameraController.getCurrentCenter();
	}

	/**
	 * Get current zoom level
	 */
	getCurrentZoom(): number {
		return this.cameraController.getCurrentZoom();
	}

	/**
	 * Update the map texture
	 */
	updateMapTexture(textureUrl: string): void {
		this.mapRenderer.updateTexture(textureUrl);
	}

	/**
	 * Show or hide coordinate grid
	 */
	setGridVisible(visible: boolean): void {
		this.mapRenderer.setGridVisible(visible);
	}

	/**
	 * Get the Babylon.js scene for advanced usage
	 */
	getScene(): Scene {
		return this.scene;
	}

	/**
	 * Get the Babylon.js engine for advanced usage
	 */
	getEngine(): Engine {
		return this.engine;
	}

	/**
	 * Dispose of the mapping system and clean up resources
	 */
	dispose(): void {
		if (this.mapRenderer) {
			this.mapRenderer.dispose();
		}
		if (this.cameraController) {
			this.cameraController.dispose();
		}
		if (this.scene) {
			this.scene.dispose();
		}
		if (this.engine) {
			this.engine.dispose();
		}
	}
}

/**
 * Initialize the mapping system when the page loads
 */
document.addEventListener("DOMContentLoaded", () => {
	try {
		// Create the mapping system
		const mappingSystem = new BabylonMappingSystem("renderCanvas", {
			showGrid: true, // Enable coordinate grid by default
		});

		// Add some example markers
		mappingSystem.addMarker(
			{ latitude: 40.7128, longitude: -74.006 }, // New York
			{ color: new Color3(1, 0, 0), height: 3 }
		);

		mappingSystem.addMarker(
			{ latitude: 51.5074, longitude: -0.1278 }, // London
			{ color: new Color3(0, 1, 0), height: 3 }
		);

		mappingSystem.addMarker(
			{ latitude: 35.6762, longitude: 139.6503 }, // Tokyo
			{ color: new Color3(0, 0, 1), height: 3 }
		);

		// Store reference globally for console access (development)
		(window as any).mappingSystem = mappingSystem;

		console.log("Babylon.js Mapping System initialized successfully!");
		console.log(
			"Access the mapping system via window.mappingSystem in the console"
		);
	} catch (error) {
		console.error("Failed to initialize mapping system:", error);
	}
});
