#!/bin/sh
# Tạo tệp mật khẩu từ biến môi trường mỗi lần khởi động. Không ghi bí mật vào image.
set -eu
umask 077
mkdir -p /mosquitto/run
: > /mosquitto/run/passwords
add() {
  if [ "${#2}" -ge 32 ]; then mosquitto_passwd -b /mosquitto/run/passwords "$1" "$2"; fi
}
add api "${MQTT_API_PASSWORD:-}"
add lab-01 "${IOT_LAB_KEY:-}"
add box-01 "${IOT_BOX_KEY:-}"
add tu-01 "${IOT_COLD_KEY:-}"
add archive-01 "${IOT_DEVICE_KEY:-}"
cp /mosquitto/config/acl /mosquitto/run/acl
chown -R mosquitto:mosquitto /mosquitto/run /mosquitto/data
exec mosquitto -c /mosquitto/config/mosquitto.conf
