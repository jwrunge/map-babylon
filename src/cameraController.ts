import {
	ArcRotateCamera,
	Vector3,
	Scene,
	Animation,
	EasingFunction,
	CircleEase,
} from "@babylonjs/core";
import { CoordinateUtils, type GeographicCoordinate } from "./coordinateUtils";

/**
 * Interface for camera animation options
 */
export interface CameraAnimationOptions {
	duration?: number;
	easing?: EasingFunction;
	onComplete?: () => void;
}

/**
 * Interface for camera bounds
 */
export interface CameraBounds {
	minZoom: number;
	maxZoom: number;
	minRadius: number;
	maxRadius: number;
}

/**
 * Controller for managing camera movement and zoom in the mapping system
 */
export class CameraController {
	private camera!: ArcRotateCamera;
	private scene: Scene;
	private bounds: CameraBounds;
	private currentCenter: GeographicCoordinate;
	private animationGroup: any; // Babylon.js AnimationGroup type

	constructor(scene: Scene, canvas: HTMLCanvasElement) {
		this.scene = scene;
		this.currentCenter = { latitude: 0, longitude: 0 };

		// Set default camera bounds
		this.bounds = {
			minZoom: 0.1,
			maxZoom: 20,
			minRadius: 5,
			maxRadius: 300,
		};

		this.createCamera(canvas);
		this.setupControls();
	}

	/**
	 * Create the arc rotate camera
	 */
	private createCamera(canvas: HTMLCanvasElement): void {
		// Create camera at a good initial position
		this.camera = new ArcRotateCamera(
			"mapCamera",
			0, // alpha (horizontal rotation)
			Math.PI / 3, // beta (vertical rotation - looking down at an angle)
			100, // radius (distance from target)
			Vector3.Zero(), // target position
			this.scene
		);

		// Set camera bounds
		this.camera.lowerRadiusLimit = this.bounds.minRadius;
		this.camera.upperRadiusLimit = this.bounds.maxRadius;
		this.camera.lowerBetaLimit = 0.1; // Prevent camera from going below the map
		this.camera.upperBetaLimit = Math.PI / 2.1; // Prevent camera from going too vertical

		// Attach camera controls to canvas
		this.camera.attachControl(canvas, true);

		// Set the camera as the active camera
		this.scene.activeCamera = this.camera;
	}

	/**
	 * Setup camera controls and behavior
	 */
	private setupControls(): void {
		// Adjust camera control sensitivity
		this.camera.panningSensibility = 100;
		this.camera.wheelDeltaPercentage = 0.01;
		this.camera.pinchDeltaPercentage = 0.01;

		// Enable camera inertia for smoother movement
		this.camera.inertia = 0.9;
		this.camera.angularSensibilityX = 1000;
		this.camera.angularSensibilityY = 1000;

		// Set camera to pan instead of rotate when dragging
		this.camera.panningAxis = new Vector3(1, 0, 1);

		// Listen for camera position changes to update current center
		this.camera.onViewMatrixChangedObservable.add(() => {
			this.updateCurrentCenter();
		});
	}

	/**
	 * Update the current center coordinate based on camera position
	 */
	private updateCurrentCenter(): void {
		const target = this.camera.getTarget();
		this.currentCenter = CoordinateUtils.worldToGeographic({
			x: target.x,
			y: target.y,
			z: target.z,
		});
	}

	/**
	 * Zoom to a specific geographic coordinate with smooth animation
	 */
	async zoomToLocation(
		coordinate: GeographicCoordinate,
		zoomLevel?: number,
		options: CameraAnimationOptions = {}
	): Promise<void> {
		const worldPos = CoordinateUtils.geographicToWorld(coordinate);
		const targetPosition = new Vector3(worldPos.x, worldPos.y, worldPos.z);

		// Calculate target radius based on zoom level
		let targetRadius = this.camera.radius;
		if (zoomLevel !== undefined) {
			targetRadius = this.calculateRadiusFromZoom(zoomLevel);
		}

		// Ensure radius is within bounds
		targetRadius = Math.max(
			this.bounds.minRadius,
			Math.min(this.bounds.maxRadius, targetRadius)
		);

		return this.animateCamera(targetPosition, targetRadius, options);
	}

	/**
	 * Animate camera to new position and radius
	 */
	private animateCamera(
		targetPosition: Vector3,
		targetRadius: number,
		options: CameraAnimationOptions
	): Promise<void> {
		return new Promise((resolve) => {
			const duration = options.duration || 2000; // 2 seconds default

			// Stop any existing animation
			if (this.animationGroup) {
				this.animationGroup.stop();
				this.animationGroup.dispose();
			}

			// Create animations for target and radius
			const targetAnimation = Animation.CreateAndStartAnimation(
				"cameraTargetAnim",
				this.camera,
				"target",
				60,
				duration / 16.67, // Convert ms to frames (60fps)
				this.camera.getTarget(),
				targetPosition,
				Animation.ANIMATIONLOOPMODE_CONSTANT,
				options.easing || new CircleEase()
			);

			const radiusAnimation = Animation.CreateAndStartAnimation(
				"cameraRadiusAnim",
				this.camera,
				"radius",
				60,
				duration / 16.67,
				this.camera.radius,
				targetRadius,
				Animation.ANIMATIONLOOPMODE_CONSTANT,
				options.easing || new CircleEase()
			);

			// Handle completion
			let completedCount = 0;
			const onAnimationComplete = () => {
				completedCount++;
				if (completedCount >= 2) {
					this.updateCurrentCenter();
					if (options.onComplete) {
						options.onComplete();
					}
					resolve();
				}
			};

			if (targetAnimation) {
				targetAnimation.onAnimationEndObservable.add(
					onAnimationComplete
				);
			}
			if (radiusAnimation) {
				radiusAnimation.onAnimationEndObservable.add(
					onAnimationComplete
				);
			}
		});
	}

	/**
	 * Calculate camera radius from zoom level
	 */
	private calculateRadiusFromZoom(zoomLevel: number): number {
		// Logarithmic zoom scale
		const normalizedZoom = Math.max(
			this.bounds.minZoom,
			Math.min(this.bounds.maxZoom, zoomLevel)
		);

		// Inverse relationship: higher zoom = smaller radius
		const factor =
			Math.log(normalizedZoom + 1) / Math.log(this.bounds.maxZoom + 1);
		return (
			this.bounds.maxRadius -
			factor * (this.bounds.maxRadius - this.bounds.minRadius)
		);
	}

	/**
	 * Calculate zoom level from camera radius
	 */
	private calculateZoomFromRadius(radius: number): number {
		const normalizedRadius = Math.max(
			this.bounds.minRadius,
			Math.min(this.bounds.maxRadius, radius)
		);

		const factor =
			(this.bounds.maxRadius - normalizedRadius) /
			(this.bounds.maxRadius - this.bounds.minRadius);

		return Math.exp(factor * Math.log(this.bounds.maxZoom + 1)) - 1;
	}

	/**
	 * Get current zoom level
	 */
	getCurrentZoom(): number {
		return this.calculateZoomFromRadius(this.camera.radius);
	}

	/**
	 * Get current center coordinate
	 */
	getCurrentCenter(): GeographicCoordinate {
		return { ...this.currentCenter };
	}

	/**
	 * Set camera bounds
	 */
	setBounds(bounds: Partial<CameraBounds>): void {
		this.bounds = { ...this.bounds, ...bounds };

		// Update camera limits
		this.camera.lowerRadiusLimit = this.bounds.minRadius;
		this.camera.upperRadiusLimit = this.bounds.maxRadius;
	}

	/**
	 * Reset camera to default position
	 */
	async resetView(options: CameraAnimationOptions = {}): Promise<void> {
		return this.zoomToLocation({ latitude: 0, longitude: 0 }, 1, options);
	}

	/**
	 * Fit camera to show specific geographic bounds
	 */
	async fitToBounds(
		bounds: { north: number; south: number; east: number; west: number },
		padding: number = 0.1,
		options: CameraAnimationOptions = {}
	): Promise<void> {
		// Calculate center of bounds
		const centerLat = (bounds.north + bounds.south) / 2;
		const centerLon = (bounds.east + bounds.west) / 2;

		// Calculate required radius to fit bounds
		const northWest = CoordinateUtils.geographicToWorld({
			latitude: bounds.north,
			longitude: bounds.west,
		});
		const southEast = CoordinateUtils.geographicToWorld({
			latitude: bounds.south,
			longitude: bounds.east,
		});

		const width = Math.abs(southEast.x - northWest.x);
		const height = Math.abs(southEast.z - northWest.z);
		const maxDimension = Math.max(width, height);

		// Calculate radius with padding
		const targetRadius =
			((maxDimension / 2) * (1 + padding)) /
			Math.tan(this.camera.fov / 2);

		const centerCoord = { latitude: centerLat, longitude: centerLon };
		const worldPos = CoordinateUtils.geographicToWorld(centerCoord);
		const targetPosition = new Vector3(worldPos.x, worldPos.y, worldPos.z);

		return this.animateCamera(targetPosition, targetRadius, options);
	}

	/**
	 * Get the camera instance for direct manipulation if needed
	 */
	getCamera(): ArcRotateCamera {
		return this.camera;
	}

	/**
	 * Dispose of the camera controller
	 */
	dispose(): void {
		if (this.animationGroup) {
			this.animationGroup.dispose();
		}
		if (this.camera) {
			this.camera.dispose();
		}
	}
}
