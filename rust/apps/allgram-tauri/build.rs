use std::path::Path;
use std::process::Command;

fn main() {
    let manifest_dir = std::env::var("CARGO_MANIFEST_DIR").unwrap_or_else(|_| ".".into());
    let repo_root = Path::new(&manifest_dir).join("../../..");
    let dist_index = repo_root.join("dist").join("index.html");

    if !dist_index.exists() {
        let npm_bin = if cfg!(target_os = "windows") { "npm.cmd" } else { "npm" };

        if !repo_root.join("node_modules").exists() {
            let install_status = Command::new(npm_bin)
                .arg("install")
                .current_dir(&repo_root)
                .status()
                .expect("не удалось запустить npm install — убедитесь, что Node.js/npm установлен");
            assert!(
                install_status.success(),
                "npm install завершился с ошибкой; выполните `npm install && npm run build` в корне проекта"
            );
        }

        let build_status = Command::new(npm_bin)
            .args(["run", "build"])
            .current_dir(&repo_root)
            .status()
            .expect("не удалось запустить npm run build — убедитесь, что Node.js/npm установлен");
        assert!(
            build_status.success(),
            "npm run build завершился с ошибкой; выполните `npm run build` в корне проекта перед cargo build"
        );
    }

    println!("cargo:rerun-if-changed=../../../dist/index.html");
    tauri_build::build();
}
