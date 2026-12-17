<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        $defaults = [
            [
                'key' => 'collections.approval_stages',
                'value' => json_encode([
                    ['key' => 'approve', 'label' => 'Manager Approval', 'permission' => 'collections.approve'],
                ]),
                'type' => 'json',
                'group' => 'collections',
                'label' => 'Approval Stages',
                'description' => 'Configurable approval chain for collection runs',
                'is_editable' => true,
                'requires_restart' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'key' => 'collections.submit_grace_minutes',
                'value' => '0',
                'type' => 'number',
                'group' => 'collections',
                'label' => 'Submission Grace Period (minutes)',
                'description' => 'Allow submission after the collection date ends',
                'is_editable' => true,
                'requires_restart' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ];

        foreach ($defaults as $setting) {
            DB::table('system_settings')->insertOrIgnore($setting);
            Cache::forget("system_setting.{$setting['key']}");
        }
    }

    public function down(): void
    {
        // Leave existing settings intact on rollback if customized.
        Cache::forget('system_setting.collections.approval_stages');
        Cache::forget('system_setting.collections.submit_grace_minutes');
    }
};
