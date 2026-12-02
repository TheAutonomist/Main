import type { RouteRecordRaw } from 'vue-router';
import type { Access } from '@/types/models';

declare module 'vue-router' {
  interface RouteMeta {
    access?: Access;
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'home', component: () => import('@/pages/IndexPage.vue') },
      {
        path: 'category/:category',
        name: 'category',
        component: () => import('@/pages/IndexPage.vue'),
        props: true,
      },
      { path: 'about', name: 'about', component: () => import('@/pages/AboutPage.vue') },
      {
        path: 'articles/:id',
        name: 'article',
        component: () => import('@/pages/ArticlePage.vue'),
        props: true,
      },
      {
        path: 'articles/:id/editor',
        name: 'article-editor',
        component: () => import('@/pages/ArticleEditorPage.vue'),
        props: true,
        meta: { access: 'staff' },
      },
      {
        path: 'editor',
        name: 'editor',
        component: () => import('@/pages/EditorPage.vue'),
        meta: { access: 'staff' },
      },
      {
        path: 'team',
        name: 'team',
        component: () => import('@/pages/EditorsPage.vue'),
        meta: { access: 'staff' },
      },
      {
        path: 'contributions',
        name: 'contributions',
        component: () => import('@/pages/ContributionsPage.vue'),
        meta: { access: 'user' },
      },
      {
        path: 'accounts',
        name: 'accounts',
        component: () => import('@/pages/AccountsPage.vue'),
        meta: { access: 'accounts' },
      },
      { path: 'login', name: 'login', component: () => import('@/pages/LoginPage.vue') },
      {
        path: ':catchAll(.*)*',
        name: 'not-found',
        component: () => import('@/pages/ErrorNotFound.vue'),
      },
    ],
  },
];

export default routes;
