<?php

declare(strict_types=1);

namespace Zion\Models;

/**
 * Accès aux tables de référence (genres musicaux et moods du Sanctuaire).
 */
final class ReferenceModel extends BaseModel
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public function getAllGenres(): array
    {
        return $this->fetchAll('SELECT id, nom, slug FROM genres ORDER BY nom ASC');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getAllMoods(): array
    {
        return $this->fetchAll('SELECT id, libelle, slug, couleur_hex FROM moods ORDER BY libelle ASC');
    }
}
