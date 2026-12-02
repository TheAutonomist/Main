<template>
  <q-page class="accounts">
    <div class="ta-container">
      <div class="page-head">
        <h1 class="page-title">帳號管理</h1>
        <q-space />
        <q-btn flat round dense icon="o_refresh" aria-label="重新整理" :loading="loading" @click="load" />
      </div>

      <div class="stat-row stat-row--5">
        <button
          v-for="f in roleFilters"
          :key="f.key"
          type="button"
          class="stat"
          :class="{ 'is-active': roleFilter === f.key }"
          @click="roleFilter = f.key"
        >
          <span class="stat__num">{{ f.count }}</span>
          <span class="stat__label">{{ f.label }}</span>
        </button>
      </div>

      <div class="filter-row">
        <q-input
          v-model="search"
          dense
          outlined
          clearable
          placeholder="搜尋名稱、Email"
          class="filter-row__search"
        >
          <template #prepend><q-icon name="o_search" /></template>
        </q-input>
      </div>

      <q-table
        flat
        class="ta-table"
        row-key="uid"
        :rows="filtered"
        :columns="columns"
        :loading="loading"
        :grid="$q.screen.lt.md"
        :pagination="{ rowsPerPage: 25, sortBy: 'role' }"
        :rows-per-page-options="[25, 50, 0]"
        no-data-label="沒有帳號"
      >
        <template #body-cell-user="p">
          <q-td :props="p">
            <div class="acct-user">
              <UserAvatar :name="p.row.displayName" :src="p.row.photoURL" dark />
              <div class="acct-user__id">
                <div class="acct-user__name">
                  {{ p.row.displayName || '—' }}
                  <span v-if="p.row.uid === auth.user?.uid" class="acct-user__me">你</span>
                </div>
                <div class="acct-user__email">{{ p.row.email }}</div>
              </div>
            </div>
          </q-td>
        </template>
        <template #body-cell-role="p">
          <q-td :props="p">
            <div v-if="locked(p.row)" class="acct-locked">
              <StatusChip :status="p.row.role" />
              <q-icon name="o_lock" size="14px" />
            </div>
            <q-select
              v-else
              :model-value="p.row.role"
              dense
              outlined
              emit-value
              map-options
              options-dense
              :options="roleOptions"
              class="acct-role"
              :loading="acting === p.row.uid + ':role'"
              @update:model-value="(r: Role) => changeRole(p.row, r)"
            />
          </q-td>
        </template>
        <template #body-cell-active="p">
          <q-td :props="p">
            <q-toggle
              :model-value="!p.row.disabled"
              :disable="locked(p.row) || acting === p.row.uid + ':active'"
              color="primary"
              dense
              @update:model-value="(v: boolean) => toggleActive(p.row, v)"
            />
          </q-td>
        </template>
        <template #body-cell-actions="p">
          <q-td :props="p">
            <q-btn
              v-if="!locked(p.row)"
              flat
              round
              dense
              size="sm"
              color="negative"
              icon="o_delete"
              :loading="acting === p.row.uid + ':delete'"
              @click="remove(p.row)"
            >
              <q-tooltip>刪除</q-tooltip>
            </q-btn>
          </q-td>
        </template>

        <template #item="p">
          <div class="acct-card" :class="{ 'is-disabled': p.row.disabled }">
            <div class="acct-user">
              <UserAvatar :name="p.row.displayName" :src="p.row.photoURL" dark />
              <div class="acct-user__id">
                <div class="acct-user__name">
                  {{ p.row.displayName || '—' }}
                  <span v-if="p.row.uid === auth.user?.uid" class="acct-user__me">你</span>
                </div>
                <div class="acct-user__email">{{ p.row.email }}</div>
              </div>
              <q-btn
                v-if="!locked(p.row)"
                flat
                round
                dense
                size="sm"
                color="negative"
                icon="o_delete"
                @click="remove(p.row)"
              />
            </div>
            <div class="acct-card__row">
              <div v-if="locked(p.row)" class="acct-locked">
                <StatusChip :status="p.row.role" />
                <q-icon name="o_lock" size="14px" />
              </div>
              <q-select
                v-else
                :model-value="p.row.role"
                dense
                outlined
                emit-value
                map-options
                options-dense
                :options="roleOptions"
                class="acct-role"
                @update:model-value="(r: Role) => changeRole(p.row, r)"
              />
              <q-space />
              <q-toggle
                :model-value="!p.row.disabled"
                :disable="locked(p.row)"
                color="primary"
                dense
                label="啟用"
                left-label
                @update:model-value="(v: boolean) => toggleActive(p.row, v)"
              />
            </div>
            <div class="acct-card__meta">
              最後登入 {{ formatDateTime(p.row.lastLoginAt) || '—' }}
            </div>
          </div>
        </template>
      </q-table>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useMeta, useQuasar, type QTableColumn } from 'quasar';
import StatusChip from '@/components/StatusChip.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { ROLES, ROLE_LABEL } from '@/constants';
import { deleteUserProfile, listUsers, setUserDisabled, setUserRole } from '@/services/users';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { formatDateTime } from '@/utils/format';
import type { Role, UserProfile } from '@/types/models';

useMeta({ title: '帳號管理' });

const $q = useQuasar();
const auth = useAuthStore();

const users = ref<UserProfile[]>([]);
const loading = ref(false);
const acting = ref('');
const search = ref<string | null>('');
const roleFilter = ref<Role | 'all'>('all');

const roleRank = (r: Role) => ROLES.indexOf(r);

/** Developer accounts and your own account cannot be modified */
const locked = (u: UserProfile) => u.role === 'developer' || u.uid === auth.user?.uid;

const roleOptions = computed(() =>
  ROLES.filter((r) => r !== 'developer' || auth.isDeveloper).map((r) => ({
    label: ROLE_LABEL[r],
    value: r,
  })),
);

const roleFilters = computed(() => [
  { key: 'all' as const, label: '全部', count: users.value.length },
  ...ROLES.map((r) => ({
    key: r,
    label: ROLE_LABEL[r],
    count: users.value.filter((u) => u.role === r).length,
  })),
]);

const filtered = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase();
  return users.value.filter(
    (u) =>
      (roleFilter.value === 'all' || u.role === roleFilter.value) &&
      (!q || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
  );
});

const columns: QTableColumn<UserProfile>[] = [
  { name: 'user', label: '帳號', field: 'displayName', align: 'left', sortable: true },
  {
    name: 'role',
    label: '角色',
    field: 'role',
    align: 'left',
    sortable: true,
    sort: (a: Role, b: Role) => roleRank(a) - roleRank(b),
  },
  { name: 'active', label: '啟用', field: 'disabled', align: 'center' },
  {
    name: 'lastLoginAt',
    label: '最後登入',
    field: (u) => u.lastLoginAt?.toMillis() ?? 0,
    format: (_v, u) => formatDateTime(u.lastLoginAt) || '—',
    align: 'left',
    sortable: true,
  },
  {
    name: 'createdAt',
    label: '建立',
    field: (u) => u.createdAt?.toMillis() ?? 0,
    format: (_v, u) => formatDateTime(u.createdAt) || '—',
    align: 'left',
    sortable: true,
  },
  { name: 'actions', label: '', field: 'uid', align: 'right' },
];

function patch(uid: string, p: Partial<UserProfile>) {
  users.value = users.value.map((u) => (u.uid === uid ? { ...u, ...p } : u));
}

async function load() {
  loading.value = true;
  try {
    users.value = await listUsers();
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e, '無法載入') });
  } finally {
    loading.value = false;
  }
}

function changeRole(u: UserProfile, role: Role) {
  if (role === u.role) return;
  const run = async () => {
    acting.value = `${u.uid}:role`;
    try {
      await setUserRole(u.uid, role, auth.user?.uid ?? '');
      patch(u.uid, { role });
      $q.notify({ message: `${u.displayName}：${ROLE_LABEL[role]}`, icon: 'o_check' });
    } catch (e) {
      $q.notify({ type: 'negative', message: errorMessage(e) });
    } finally {
      acting.value = '';
    }
  };
  // Once assigned developer, the account can no longer be modified, so confirm again
  if (role === 'developer') {
    $q.dialog({
      title: '指派為開發者？',
      message: `${u.displayName}（${u.email}）指派後無法降級或刪除`,
      cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
      ok: { unelevated: true, noCaps: true, label: '指派', color: 'primary' },
    }).onOk(run);
  } else {
    void run();
  }
}

async function toggleActive(u: UserProfile, active: boolean) {
  acting.value = `${u.uid}:active`;
  try {
    await setUserDisabled(u.uid, !active, auth.user?.uid ?? '');
    patch(u.uid, { disabled: !active });
  } catch (e) {
    $q.notify({ type: 'negative', message: errorMessage(e) });
  } finally {
    acting.value = '';
  }
}

function remove(u: UserProfile) {
  $q.dialog({
    title: '刪除帳號？',
    message: `${u.displayName}（${u.email}）`,
    cancel: { flat: true, noCaps: true, label: '取消', color: 'grey-8' },
    ok: { unelevated: true, noCaps: true, label: '刪除', color: 'negative' },
  }).onOk(async () => {
    acting.value = `${u.uid}:delete`;
    try {
      await deleteUserProfile(u.uid);
      users.value = users.value.filter((x) => x.uid !== u.uid);
    } catch (e) {
      $q.notify({ type: 'negative', message: errorMessage(e) });
    } finally {
      acting.value = '';
    }
  });
}

onMounted(load);
</script>
