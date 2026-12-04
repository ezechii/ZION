FROM php:8.3-fpm-alpine

# Bibliothèques runtime + compilation propre des extensions PHP 8.3 pour ZION
RUN apk add --no-cache \
        icu-libs \
        oniguruma \
        git \
        unzip \
    && apk add --no-cache --virtual .build-deps \
        $PHPIZE_DEPS \
        icu-dev \
        oniguruma-dev \
    && docker-php-ext-install \
        pdo \
        pdo_mysql \
        mbstring \
        intl \
        opcache \
    && apk del .build-deps

# Composer 2 disponible dans le conteneur API (autoload PSR-4, linters, tests)
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html/api

EXPOSE 9000
CMD ["php-fpm"]
