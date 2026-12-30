FROM eclipse-mosquitto:2.0.22
COPY mosquitto.conf acl /mosquitto/config/
COPY start.sh /start.sh
RUN sed -i 's/\r$//' /start.sh /mosquitto/config/acl /mosquitto/config/mosquitto.conf && chmod 755 /start.sh
ENTRYPOINT ["/start.sh"]
