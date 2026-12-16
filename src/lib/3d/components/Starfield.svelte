<script lang="ts">
	import type { StarCoordinate } from '$lib/3d/types';
	import { randomBetween } from '$lib/util';
	import { T, useTask } from '@threlte/core';

	import { onMount } from 'svelte';
	import type { Object3D } from 'three';

	const STARS = 1000;
	const STAR_SIZE = 1;
	const STAR_VELOCITY = 0.1;
	const STAR_COLORS = [
		'#e9ecef',
		'red',
		'blue',
		'green',
		'yellow',
		'purple',
		'orange',
		'pink',
		'cyan',
		'magenta',
		'lime',
		'teal',
		'indigo',
		'violet',
		'brown',
		'grey'
	];

	let width = $state(0);
	let height = $state(0);

	// The start positions. They are set one time.
	let starfieldCoordinates: StarCoordinate[] = $state.raw([]);
	const stars: Object3D[] = [];

	onMount(() => {
		width = window.innerWidth;
		height = window.innerHeight;

		starfieldCoordinates = Array.from({ length: STARS }, () => ({
			x: randomBetween((width / 2) * -1, width / 2),
			y: randomBetween((height / 2) * -1, height / 2),
			z: randomBetween(-1000, 1000),
			opacity: 0
		}));
	});

	// Move the objects directly. A state update for 1000 stars in each frame is too slow.
	useTask((delta) => {
		for (let i = 0; i < stars.length; i++) {
			const { position } = stars[i];
			position.z = position.z > 1000 ? -1000 : position.z + delta * STAR_VELOCITY * i;
		}
	});
</script>

<T.PerspectiveCamera
	makeDefault
	position={[0, 0, 5]}
	fov={45}
	aspect={width / height || 1}
	oncreate={(ref) => {
		ref.lookAt(0, 0, 0);
	}}
/>

{#each starfieldCoordinates as star, i}
	<T.Points
		position={[star.x, star.y, star.z]}
		scale={[STAR_SIZE, STAR_SIZE, STAR_SIZE]}
		oncreate={(ref) => {
			stars[i] = ref;
		}}
	>
		<T.SphereGeometry radius={5} widthSegments={32} heightSegments={32}></T.SphereGeometry>
		<T.MeshBasicMaterial color={STAR_COLORS[i % STAR_COLORS.length]} />
	</T.Points>
{/each}
