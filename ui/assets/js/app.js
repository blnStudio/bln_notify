new Vue({
  el: "#app",
  data: function () {
    return {
      positions: [
        "top-right",
        "top-center",
        "top-left",
        "middle-right",
        "middle-center",
        "middle-left",
        "bottom-right",
        "bottom-center",
        "bottom-left",
      ],
      selectedPosition: "top-right",
      notificationContainers: {},
      notificationCount: 0,
      useBackground: true,
      contentAlignment: "start",
      isRTL: false,
      notificationTimers: {},
      activeNotifications: {},
    };
  },
  created: function () {
    this.positions.forEach((position) => {
      this.$set(this.notificationContainers, position, []);
    });

    window.addEventListener("message", (event) => {
      if (event.data.type === "BLN_NOTIFY") {
        this.PlaySound(event.data.options?.customSound);
        this.notify(event.data.options);
      } else if (event.data.type === "BLN_NOTIFY_KEY_PRESSED") {
        this.handleKeyPress(
          event.data.notificationId,
          event.data.key,
          event.data.placement
        );
      }
    });
  },
  methods: {
    notify: function (options) {
      var uniqueId = options.uniqueId !== undefined ? options.uniqueId : this.notificationCount++;

      if (this.activeNotifications[uniqueId]) {
        let existingNotification = this.activeNotifications[uniqueId];
        existingNotification.title = options.title || existingNotification.title;
        existingNotification.description = options.description || existingNotification.description;
        existingNotification.icon = options.icon || existingNotification.icon;
        return;
      }

      var duration = options.duration || 5000;

      const notification = {
        id: uniqueId,
        title: options.title || null,
        description: options.description || null,
        icon: options.icon || null,
        useBackground:
          options.useBackground !== undefined
            ? options.useBackground
            : this.useBackground,
        contentAlignment: options.contentAlignment || this.contentAlignment,
        isRTL: options.isRTL !== undefined ? options.isRTL : this.isRTL,
        duration: duration,
        remainingTime: duration / 1000,
        progress: {
          enabled: options.progress?.enabled ?? false,
          type: options.progress?.type || "bar",
          color: options.progress?.color || "#fff",
          segments: options.progress?.segments || 16,
          value: 1,
        },
        keyActions: options.keyActions || {},
      };

      const placement = options.placement || this.selectedPosition;
      this.$set(this.notificationContainers, placement, [
        notification,
        ...this.notificationContainers[placement],
      ]);

      this.activeNotifications[uniqueId] = notification;

      if (notification.progress.enabled) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            notification.progress.value = 0;
          });
        });

        if (notification.progress.type === "circle") {
          const startTime = Date.now();
          const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            notification.remainingTime = Math.max(
              0,
              (duration - elapsed) / 1000
            );

            if (elapsed >= duration) {
              clearInterval(interval);
            }
          }, 100);
        }
      }
      const timerId = setTimeout(() => {
        this.removeNotification(placement, uniqueId);
      }, duration);

      this.notificationTimers[uniqueId] = timerId;
    },
    removeNotification: function (position, id) {
      if (this.notificationTimers[id]) {
        clearTimeout(this.notificationTimers[id]);
        delete this.notificationTimers[id];
      }

      var index = this.notificationContainers[position].findIndex(
        (n) => n.id === id
      );
      if (index !== -1) {
        this.notificationContainers[position].splice(index, 1);
      }

      delete this.activeNotifications[id];

      this.PlaySound();
    },
    getIconUrl: function (icon) {
      if (icon.includes("//")) {
        return icon;
      }
      return `./assets/imgs/icons/${icon}.png`;
    },
    PlaySound(soundData) {
      fetch(`https://${GetParentResourceName()}/playSound`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(soundData || {}),
      });
    },
    handleKeyPress: function (notificationId, key, placement) {
      // no parseInt: notificationId can be a non-numeric custom uniqueId
      const notification = this.notificationContainers[placement]?.find(
        (n) => n.id === notificationId
      );

      if (notification) {
        this.$emit("notification-key-pressed", { notificationId, key });
        this.removeNotification(placement, notificationId);
      }
    },
  },
});
