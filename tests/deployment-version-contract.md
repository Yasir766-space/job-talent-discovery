# TEST deployment version marker

The TEST Worker health endpoint reports `JTD_BUILD_COMMIT_SHA` as its primary deployment version. The TEST deployment workflow sets this value from `github.sha`. This dedicated marker avoids stale dashboard variables from older deployments masking the currently deployed build. Production configuration is not part of this contract.
