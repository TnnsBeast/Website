(function () {
	'use strict';

	var body = document.body;
	var videos = Array.prototype.slice.call(document.querySelectorAll('.project-video'));
	var slides = Array.prototype.slice.call(document.querySelectorAll('.project-slide'));
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var slideIndex = 0;
	var slideTimer = null;

	// Reveal the shell as soon as the DOM is ready. Waiting for every image and
	// media request made slow connections look like a failed page load.
	window.setTimeout(function () {
		body.classList.remove('is-preload');
	}, 100);

	function hydrateVideo(video) {
		if (video.dataset.loaded === 'true')
			return;

		Array.prototype.forEach.call(video.querySelectorAll('source[data-src]'), function (source) {
			source.src = source.dataset.src;
		});

		video.muted = true;
		video.defaultMuted = true;
		video.playsInline = true;
		video.dataset.loaded = 'true';
		video.load();
	}

	function playVideo(video) {
		hydrateVideo(video);

		// Don't restart a video the viewer paused with the minimal player.
		if (video.dataset.userPaused === 'true')
			return;

		var playRequest = video.play();

		if (playRequest && typeof playRequest.catch === 'function') {
			playRequest.catch(function () {
				// Controls remain visible if a browser or user preference blocks autoplay.
				video.classList.add('autoplay-blocked');
			});
		}
	}

	function pauseVideo(video) {
		if (!video.paused)
			video.pause();
	}

	videos.forEach(function (video) {
		video.muted = true;
		video.defaultMuted = true;
		video.setAttribute('muted', '');
		video.setAttribute('playsinline', '');
		video.addEventListener('playing', function () {
			video.classList.remove('autoplay-blocked');
		});
		video.addEventListener('error', function () {
			video.classList.add('media-error');
		});
	});

	if ('IntersectionObserver' in window) {
		var videoObserver = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting && document.visibilityState !== 'hidden')
					playVideo(entry.target);
				else
					pauseVideo(entry.target);
			});
		}, {
			root: null,
			rootMargin: '180px 0px',
			threshold: 0.05
		});

		videos.forEach(function (video) {
			videoObserver.observe(video);
		});
	}
	else {
		var refreshVideos = function () {
			videos.forEach(function (video) {
				var rect = video.getBoundingClientRect();
				var nearby = rect.bottom >= -180 && rect.top <= window.innerHeight + 180;
				if (nearby && document.visibilityState !== 'hidden')
					playVideo(video);
				else
					pauseVideo(video);
			});
		};

		window.addEventListener('scroll', refreshVideos, { passive: true });
		window.addEventListener('resize', refreshVideos);
		window.addEventListener('hashchange', function () {
			window.setTimeout(refreshVideos, 400);
		});
		refreshVideos();
	}

	// Minimal player for figure.video-frame.is-minimal: replaces the browser's
	// controls with play/pause, a thin progress line and full screen.
	var ICONS = {
		play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
		pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
		fullscreen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z"/></svg>'
	};

	function makeButton(className, label, icon) {
		var button = document.createElement('button');
		button.type = 'button';
		button.className = 'player-button ' + className;
		button.setAttribute('aria-label', label);
		button.innerHTML = icon;
		return button;
	}

	function setUpMinimalPlayer(frame) {
		var video = frame.querySelector('video');
		if (!video)
			return;

		video.controls = false;
		video.removeAttribute('controls');

		var player = document.createElement('div');
		player.className = 'player is-paused';
		video.parentNode.insertBefore(player, video);
		player.appendChild(video);

		var controls = document.createElement('div');
		controls.className = 'player-controls';
		var toggle = makeButton('player-toggle', 'Play video', ICONS.play);
		var progress = document.createElement('div');
		progress.className = 'player-progress';
		var fill = document.createElement('span');
		progress.appendChild(fill);
		var fullscreen = makeButton('player-fullscreen', 'Full screen', ICONS.fullscreen);
		controls.appendChild(toggle);
		controls.appendChild(progress);
		controls.appendChild(fullscreen);
		player.appendChild(controls);

		var frameRequest = null;

		function drawProgress() {
			var fraction = video.duration ? video.currentTime / video.duration : 0;
			fill.style.width = (fraction * 100) + '%';
		}

		// Redraw every frame while playing for a smooth line. timeupdate below
		// covers browsers that throttle animation frames.
		function tick() {
			drawProgress();
			frameRequest = video.paused ? null : window.requestAnimationFrame(tick);
		}

		video.addEventListener('timeupdate', drawProgress);

		function togglePlayback() {
			if (video.paused) {
				delete video.dataset.userPaused;
				playVideo(video);
			}
			else {
				video.dataset.userPaused = 'true';
				video.pause();
			}
		}

		video.addEventListener('play', function () {
			player.classList.remove('is-paused');
			toggle.innerHTML = ICONS.pause;
			toggle.setAttribute('aria-label', 'Pause video');
			if (frameRequest === null)
				frameRequest = window.requestAnimationFrame(tick);
		});

		video.addEventListener('pause', function () {
			player.classList.add('is-paused');
			toggle.innerHTML = ICONS.play;
			toggle.setAttribute('aria-label', 'Play video');
			drawProgress();
		});

		video.addEventListener('click', togglePlayback);
		toggle.addEventListener('click', togglePlayback);

		progress.addEventListener('click', function (event) {
			if (!video.duration)
				return;
			var rect = progress.getBoundingClientRect();
			var fraction = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
			video.currentTime = fraction * video.duration;
			drawProgress();
		});

		fullscreen.addEventListener('click', function () {
			hydrateVideo(video);
			if (video.requestFullscreen)
				video.requestFullscreen();
			else if (video.webkitEnterFullscreen)
				video.webkitEnterFullscreen();
			else if (video.webkitRequestFullscreen)
				video.webkitRequestFullscreen();
		});
	}

	Array.prototype.forEach.call(document.querySelectorAll('.video-frame.is-minimal'), setUpMinimalPlayer);

	function showSlide(index) {
		slides.forEach(function (slide, currentIndex) {
			var active = currentIndex === index;
			slide.classList.toggle('is-active', active);
			slide.setAttribute('aria-hidden', active ? 'false' : 'true');
		});
	}

	function stopSlideshow() {
		if (slideTimer !== null) {
			window.clearInterval(slideTimer);
			slideTimer = null;
		}
	}

	function updateSlideshow() {
		stopSlideshow();

		if (!slides.length || reduceMotion || location.hash !== '#projects' || document.visibilityState === 'hidden')
			return;

		slideTimer = window.setInterval(function () {
			slideIndex = (slideIndex + 1) % slides.length;
			showSlide(slideIndex);
		}, 4000);
	}

	if (slides.length)
		showSlide(slideIndex);

	window.addEventListener('hashchange', updateSlideshow);
	document.addEventListener('visibilitychange', function () {
		if (document.visibilityState === 'hidden')
			videos.forEach(pauseVideo);
		updateSlideshow();
	});
	updateSlideshow();
})();
