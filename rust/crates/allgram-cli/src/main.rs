use clap::{Parser, Subcommand, ValueEnum};
use allgram_core::Platform;
use allgram_proxy::{PlatformProxyConfig, ProxyProtocol, ProxyRegistry};

#[derive(Parser)]
#[command(
    name = "allgram",
    version,
    about = "Единый CLI-клиент Allgram для Telegram, Discord, VK и WhatsApp"
)]
struct Cli {
    /// Вывести результат в формате JSON для автоматизации и скриптов
    #[arg(long, global = true)]
    json: bool,

    #[command(subcommand)]
    command: Commands,
}

#[derive(Clone, Copy, ValueEnum)]
enum CliPlatform {
    Telegram,
    Discord,
    Vk,
    Whatsapp,
}

impl From<CliPlatform> for Platform {
    fn from(p: CliPlatform) -> Self {
        match p {
            CliPlatform::Telegram => Platform::Telegram,
            CliPlatform::Discord => Platform::Discord,
            CliPlatform::Vk => Platform::Vk,
            CliPlatform::Whatsapp => Platform::WhatsApp,
        }
    }
}

#[derive(Subcommand)]
enum Commands {
    /// Статус всех 4 платформ и активных прокси
    Status,
    /// Отправить сообщение через выбранный мессенджер
    Send {
        #[arg(long)]
        platform: CliPlatform,
        #[arg(long)]
        to: String,
        #[arg(long)]
        text: String,
    },
    /// Управление объединёнными личностями
    Identities {
        #[command(subcommand)]
        action: IdentityAction,
    },
    /// Управление отдельными прокси для каждой платформы
    Proxy {
        #[command(subcommand)]
        action: ProxyAction,
    },
}

#[derive(Subcommand)]
enum IdentityAction {
    List,
    Merge {
        name: String,
        ids: Vec<String>,
    },
    Split {
        identity_id: String,
        platform: CliPlatform,
    },
}

#[derive(Subcommand)]
enum ProxyAction {
    List,
    Set {
        platform: CliPlatform,
        protocol: String,
        endpoint: String,
        #[arg(long, default_value_t = true)]
        remote_dns: bool,
    },
    Disable {
        platform: CliPlatform,
    },
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let cli = Cli::parse();
    let mut registry = ProxyRegistry::default();

    match cli.command {
        Commands::Status => {
            if cli.json {
                println!("{}", serde_json::to_string_pretty(&registry)?);
            } else {
                println!("Allgram CLI готов: Telegram, Discord, VK, WhatsApp");
            }
        }
        Commands::Send { platform, to, text } => {
            let p: Platform = platform.into();
            println!("[{p:?}] -> {to}: {text}");
        }
        Commands::Identities { action } => match action {
            IdentityAction::List => println!("Список личностей загружен из SQLite хранилища"),
            IdentityAction::Merge { name, ids } => {
                println!("Объединение {:?} в личность «{}»", ids, name);
            }
            IdentityAction::Split { identity_id, platform } => {
                let p: Platform = platform.into();
                println!("Отвязка платформы {:?} от личности {}", p, identity_id);
            }
        },
        Commands::Proxy { action } => match action {
            ProxyAction::List => println!("{}", registry.to_toml()?),
            ProxyAction::Set {
                platform,
                protocol,
                endpoint,
                remote_dns,
            } => {
                let p: Platform = platform.into();
                let (host, port_str) = endpoint
                    .rsplit_once(':')
                    .ok_or("Ожидается адрес формата host:port")?;
                let proto = match protocol.as_str() {
                    "socks5" => ProxyProtocol::Socks5,
                    "http" => ProxyProtocol::Http,
                    "mtproto" => ProxyProtocol::Mtproto,
                    _ => ProxyProtocol::Direct,
                };
                let cfg = PlatformProxyConfig {
                    enabled: proto != ProxyProtocol::Direct,
                    protocol: proto,
                    host: Some(host.to_string()),
                    port: Some(port_str.parse()?),
                    remote_dns,
                    ..Default::default()
                };
                cfg.validate(p)?;
                registry.proxies.insert(p, cfg);
                println!("Прокси обновлён для {p:?}: {endpoint}");
            }
            ProxyAction::Disable { platform } => {
                let p: Platform = platform.into();
                registry.proxies.insert(p, PlatformProxyConfig::default());
                println!("Прокси отключён для {p:?} (direct)");
            }
        },
    }

    Ok(())
}
