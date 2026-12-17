<?php

use App\Support\PermissionCatalog;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        $now = now();

        foreach (PermissionCatalog::allPermissions() as $permissionName) {
            DB::table('permissions')->insertOrIgnore([
                'name' => $permissionName,
                'guard_name' => 'web',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        $permissionIds = DB::table('permissions')
            ->where('guard_name', 'web')
            ->pluck('id', 'name');

        DB::table('roles')->insertOrIgnore([
            'name' => 'loan',
            'guard_name' => 'web',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $presets = PermissionCatalog::rolePresets();
        foreach (['admin', 'chairman', 'manager', 'accountant', 'developer', 'loan'] as $roleName) {
            $roleId = DB::table('roles')->where('name', $roleName)->where('guard_name', 'web')->value('id');
            if (! $roleId || ! isset($presets[$roleName])) {
                continue;
            }

            foreach ($presets[$roleName] as $permissionName) {
                $permissionId = $permissionIds[$permissionName] ?? null;
                if ($permissionId) {
                    DB::table('role_has_permissions')->insertOrIgnore([
                        'permission_id' => $permissionId,
                        'role_id' => $roleId,
                    ]);
                }
            }
        }

        $loanRoleId = DB::table('roles')->where('name', 'loan')->where('guard_name', 'web')->value('id');

        if ($loanRoleId && Schema::hasTable('loan_role_migration_user_backup')) {
            $backups = DB::table('loan_role_migration_user_backup')->get();
            foreach ($backups as $backup) {
                $user = DB::table('users')->where('id', $backup->user_id)->first();
                if (! $user || $user->role !== 'unassigned_officer') {
                    continue;
                }

                DB::table('users')
                    ->where('id', $backup->user_id)
                    ->update(['role' => 'loan']);

                if ($backup->had_role_assignment) {
                    DB::table('model_has_roles')->insertOrIgnore([
                        'role_id' => $loanRoleId,
                        'model_type' => 'App\\Models\\User',
                        'model_id' => $backup->user_id,
                    ]);
                }
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $loanRoleId = DB::table('roles')->where('name', 'loan')->where('guard_name', 'web')->value('id');

        if ($loanRoleId && Schema::hasTable('loan_role_migration_user_backup')) {
            $backupUserIds = DB::table('loan_role_migration_user_backup')->pluck('user_id');
            if ($backupUserIds->isNotEmpty()) {
                DB::table('users')
                    ->whereIn('id', $backupUserIds)
                    ->where('role', 'loan')
                    ->update(['role' => 'unassigned_officer']);

                DB::table('model_has_roles')
                    ->where('role_id', $loanRoleId)
                    ->where('model_type', 'App\\Models\\User')
                    ->whereIn('model_id', $backupUserIds)
                    ->delete();
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
