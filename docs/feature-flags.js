(function () {
  const config = window.FEATURE_FLAGS_CONFIG || {};
  const userPattern = /^[A-Za-z0-9._-]+$/;

  function getCurrentUserId() {
    const queryUserId = new URLSearchParams(window.location.search).get("userId");
    let userId = queryUserId;

    if (!userId) {
      try {
        userId = window.localStorage.getItem("study-user-id");
      } catch {
        userId = null;
      }
    }

    return userId && userPattern.test(userId) ? userId : "anonymous";
  }

  window.FeatureFlags = Object.freeze({
    getUserId: getCurrentUserId,
    isEnabled(name) {
      const flag = config[name];
      if (!flag || flag.enabled !== true || !Array.isArray(flag.users)) return false;
      return flag.users.length === 0 || flag.users.includes(getCurrentUserId());
    }
  });
})();
