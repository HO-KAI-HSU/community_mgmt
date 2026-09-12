<template>
  <div>
    <!-- Navbar -->
    <nav class="main-header navbar navbar-expand navbar-white navbar-light">
      <!-- Left navbar links -->
      <ul class="navbar-nav">
        <li class="nav-item">
          <a class="nav-link" data-widget="pushmenu" href="#" role="button">
            <i class="fas fa-bars"></i>
          </a>
        </li>
      </ul>

      <!-- Right navbar links -->
      <ul class="navbar-nav ml-auto">
        <li class="nav-item d-none d-sm-inline-block">
          <a class="nav-link" style="cursor: default" href="javascript:void(0)"
            >{{ user.name }} 您好</a
          >
        </li>
        <li class="nav-item d-none d-sm-inline-block">
          <a @click="logout()" class="nav-link" style="cursor: pointer">登出</a>
        </li>
      </ul>
    </nav>
    <!-- /.navbar -->

    <!-- Main Sidebar Container -->
    <aside class="main-sidebar sidebar-dark-primary elevation-4">
      <!-- Brand Logo -->
      <a href="/" class="brand-link">
        <img src="./assets/logo.png" class="brand-image" style="opacity: 0.8" />
        <span class="brand-text font-weight-light" style="height: 30px"
          >管理後台</span>
      </a>

      <!-- Sidebar -->
      <div class="sidebar">
        <!-- Sidebar Menu -->
        <nav class="mt-2">
          <ul
            class="nav nav-pills nav-sidebar flex-column"
            data-widget="treeview"
            role="menu"
            data-accordion="false">
            <li class="nav-header">系統管理</li>
            <li class="nav-item" v-auth="'Account'">
              <router-link to="/account" class="nav-link">
                <i class="nav-icon fas fa-table"></i>
                <p>帳號及權限管理</p>
              </router-link>
            </li>
            <li class="nav-item" v-auth="'Banner'">
              <router-link to="/banner" class="nav-link">
                <i class="nav-icon fas fa-table"></i>
                <p>Banner管理</p>
              </router-link>
            </li>
            <li class="nav-header">社區物管</li>
            <li class="nav-item">
              <router-link to="/" class="nav-link">
                <i class="nav-icon fas fa-th-large"></i>
                <p>物管總覽</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/rules" class="nav-link">
                <i class="nav-icon fas fa-book-open"></i>
                <p>社區公約管理</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/logistics" class="nav-link">
                <i class="nav-icon fas fa-box"></i>
                <p>郵務管理</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/patrol" class="nav-link">
                <i class="nav-icon fas fa-route"></i>
                <p>巡邏管理</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/facilities" class="nav-link">
                <i class="nav-icon fas fa-dumbbell"></i>
                <p>公設管理</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/assets" class="nav-link">
                <i class="nav-icon fas fa-tools"></i>
                <p>資產管理</p>
              </router-link>
            </li>
            <li class="nav-item">
              <router-link to="/community/points" class="nav-link">
                <i class="nav-icon fas fa-coins"></i>
                <p>點數管理</p>
              </router-link>
            </li>
          </ul>
        </nav>
        <!-- /.sidebar-menu -->
      </div>
      <!-- /.sidebar -->
    </aside>
    <!-- Content Wrapper. Contains page content -->
    <div class="content-wrapper">
      <router-view />
    </div>
    <!-- /.content-wrapper -->
    <!-- <footer class="main-footer">
      <strong>
        Copyright &copy; 2014-2019
        <a href="http://adminlte.io">AdminLTE.io</a>.
      </strong>
      All rights reserved.
      <div class="float-right d-none d-sm-inline-block">
        <b>Version</b> 3.0.4
      </div>
    </footer>-->

    <!-- Control Sidebar -->
    <aside class="control-sidebar control-sidebar-dark">
      <!-- Control sidebar content goes here -->
    </aside>
    <!-- /.control-sidebar -->
  </div>
</template>
<script>
import user from "./plugins/user";

export default {
  data() {
    return {
      user: user.user,
    };
  },
  created() {
    user.addOnUpdateHandler(this.handleUserUpdate);
    if (!user.user || !user.user.t) {
      window.location.href = "login.html";
    }
  },
  beforeUnmount() {
    user.removeOnUpdateHandler(this.handleUserUpdate);
  },
  methods: {
    handleUserUpdate(currentUser) {
      this.user = currentUser.user;
      if (!this.user || !this.user.t) {
        window.location.href = "login.html";
      }
    },
    logout() {
      confirm("請問是否要登出?", (r) => {
        user.logout();
        if (!user.user || !user.user.isPreview) {
          window.location.href = "login.html";
        }
      });
    },
  },
};
</script>
