<template>
  <section class="content pt-4">
    <div class="container-fluid">
      <div class="callout callout-warning">
        <h5>沒有權限</h5>
        <p class="mb-2">您的帳號沒有檢視這個頁面的權限。如需使用，請洽系統管理者調整角色權限。</p>
        <router-link to="/" class="btn btn-sm btn-default">回首頁</router-link>
      </div>
    </div>
  </section>
</template>

<script>
export default {
  name: "Forbidden",
};
</script>
