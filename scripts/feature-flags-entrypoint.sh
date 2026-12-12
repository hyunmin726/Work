#!/bin/sh
set -eu

validate_enabled() {
  case "$2" in
    true|false) ;;
    *)
      printf 'Invalid value for %s: expected true or false\n' "$1" >&2
      exit 1
      ;;
  esac
}

validate_users() {
  case "$2" in
    *[!a-zA-Z0-9._,-]*|,*|*,|*,,*)
      printf 'Invalid user list for %s: use comma-separated IDs containing only letters, digits, dot, underscore, or hyphen\n' "$1" >&2
      exit 1
      ;;
  esac
}

write_flag() {
  flag_name=$1
  enabled_value=$2
  users_value=$3

  printf '  "%s": {"enabled": %s, "users": [' "$flag_name" "$enabled_value"
  if [ -n "$users_value" ]; then
    printf '%s' "$users_value" | tr ',' '\n' | while IFS= read -r user_id; do
      printf '"%s",' "$user_id"
    done | sed 's/,$//'
  fi
  printf ']},\n'
}

LEARNING_ENABLED=${FEATURE_LEARNING_INSIGHTS_ENABLED:-true}
LEARNING_USERS=${FEATURE_LEARNING_INSIGHTS_USERS:-}
GRADE_ENABLED=${FEATURE_GRADE_PREDICTION_ENABLED:-true}
GRADE_USERS=${FEATURE_GRADE_PREDICTION_USERS:-}
DORA_ENABLED=${FEATURE_DORA_CHARTS_ENABLED:-true}
DORA_USERS=${FEATURE_DORA_CHARTS_USERS:-}

validate_enabled FEATURE_LEARNING_INSIGHTS_ENABLED "$LEARNING_ENABLED"
validate_users FEATURE_LEARNING_INSIGHTS_USERS "$LEARNING_USERS"
validate_enabled FEATURE_GRADE_PREDICTION_ENABLED "$GRADE_ENABLED"
validate_users FEATURE_GRADE_PREDICTION_USERS "$GRADE_USERS"
validate_enabled FEATURE_DORA_CHARTS_ENABLED "$DORA_ENABLED"
validate_users FEATURE_DORA_CHARTS_USERS "$DORA_USERS"

config_file=/usr/share/nginx/html/feature-flags-config.js
temporary_file="${config_file}.tmp"
{
  printf 'window.FEATURE_FLAGS_CONFIG = {\n'
  write_flag learningInsights "$LEARNING_ENABLED" "$LEARNING_USERS"
  write_flag gradePrediction "$GRADE_ENABLED" "$GRADE_USERS"
  write_flag doraCharts "$DORA_ENABLED" "$DORA_USERS"
  printf '};\n'
} > "$temporary_file"
mv "$temporary_file" "$config_file"
